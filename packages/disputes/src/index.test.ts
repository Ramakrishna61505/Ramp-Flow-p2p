import { describe, expect, it } from 'vitest';
import { LedgerEngine } from '@ramp-flow/ledger';
import type { MarketplaceAd } from '@ramp-flow/marketplace';
import { OrderEngine } from '@ramp-flow/orders';
import { DisputeEngine } from './index';

async function setupDisputedOrder() {
  const ledger = new LedgerEngine();
  const { availableCode } = ledger.provisionUserAccounts('seller-1', 'USDT');
  const settlementCode = ledger.provisionPlatformAccount('USDT', 'PROVIDER_SETTLEMENT');
  await ledger.postJournal({
    referenceType: 'DEPOSIT',
    referenceId: 'dep-1',
    idempotencyKey: 'dep-seed',
    description: 'Seed 100 USDT',
    entries: [
      { accountCode: settlementCode, direction: 'DEBIT', amountMicros: 100_00000000n, asset: 'USDT' },
      { accountCode: availableCode, direction: 'CREDIT', amountMicros: 100_00000000n, asset: 'USDT' },
    ],
  });

  const orderEngine = new OrderEngine(ledger);
  const ad: MarketplaceAd = {
    id: 'ad-1',
    ownerUserId: 'seller-1',
    ownerWalletName: 'crow_seller',
    side: 'SELL',
    asset: 'USDT',
    priceInr: 90,
    totalQuantity: 100,
    remainingQuantity: 100,
    minFiatInr: 900,
    maxFiatInr: 9000,
    paymentWindowMin: 15,
    paymentMethodTypes: ['UPI'],
    status: 'ONLINE',
  };
  const order = await orderEngine.createOrder({
    ad,
    takerUserId: 'buyer-1',
    quantity: 50,
    idempotencyKey: 'ord-1',
    buyerFeeBps: 50,
  });
  orderEngine.markPaymentMade({ orderId: order.id, actorUserId: 'buyer-1' });
  return { ledger, order };
}

describe('DisputeEngine RBAC, evidence, and resolution', () => {
  it('keeps funds locked during review, isolates internal notes, and restricts financial resolution to SUPER_ADMIN', async () => {
    const { ledger, order } = await setupDisputedOrder();
    const disputes = new DisputeEngine(ledger);

    const dispute = disputes.openDispute({
      order,
      actorUserId: 'buyer-1',
      category: 'PAYMENT_NOT_CONFIRMED',
      description: 'Paid via UPI, seller has not released.',
    });

    expect(order.status).toBe('DISPUTED');
    expect(ledger.getBalance('seller-1', 'USDT').lockedMicros).toBe(50_00000000n);

    // Participant cannot create internal notes
    expect(() =>
      disputes.addMessage({
        disputeId: dispute.id,
        order,
        senderUserId: 'buyer-1',
        adminRole: null,
        isInternalNote: true,
        body: 'Sneaky note',
      }),
    ).toThrow('Only admins can post internal notes');

    // Participant posts evidence, SUPPORT_ADMIN posts internal note
    disputes.addMessage({
      disputeId: dispute.id,
      order,
      senderUserId: 'buyer-1',
      adminRole: null,
      isInternalNote: false,
      body: 'UTR screenshot attached',
      evidenceObjectPath: `${order.id}/upi-receipt.png`,
    });
    disputes.addMessage({
      disputeId: dispute.id,
      order,
      senderUserId: 'support-1',
      adminRole: 'SUPPORT_ADMIN',
      isInternalNote: true,
      body: 'Verified UTR matches INR amount; escalating to SUPER_ADMIN.',
    });

    expect(disputes.listVisibleMessages({ disputeId: dispute.id, isAdmin: false })).toHaveLength(1);
    expect(disputes.listVisibleMessages({ disputeId: dispute.id, isAdmin: true })).toHaveLength(2);

    // SUPPORT_ADMIN cannot execute financial resolution
    await expect(
      disputes.resolveDispute({
        disputeId: dispute.id,
        order,
        adminUserId: 'support-1',
        adminRole: 'SUPPORT_ADMIN',
        resolutionCode: 'RELEASE_TO_BUYER',
        reason: 'Trying to resolve',
        idempotencyKey: 'res-1',
      }),
    ).rejects.toThrow('SUPER_ADMIN permission required');

    // SUPER_ADMIN resolves -> releases to buyer, logs audit event, passes reconciliation
    const resolved = await disputes.resolveDispute({
      disputeId: dispute.id,
      order,
      adminUserId: 'super-1',
      adminRole: 'SUPER_ADMIN',
      resolutionCode: 'RELEASE_TO_BUYER',
      reason: 'Bank statement verified',
      idempotencyKey: 'res-1',
    });

    expect(resolved.status).toBe('RESOLVED');
    expect(order.status).toBe('COMPLETED');
    expect(ledger.getBalance('buyer-1', 'USDT').availableMicros).toBe(49_75000000n);
    expect(disputes.getAuditLogs().some((a) => a.action === 'DISPUTE_RESOLUTION')).toBe(true);
    expect(ledger.reconcile()).toEqual([]);
  });

  it('refunds locked escrow back to seller on REFUND_TO_SELLER', async () => {
    const { ledger, order } = await setupDisputedOrder();
    const disputes = new DisputeEngine(ledger);

    const dispute = disputes.openDispute({
      order,
      actorUserId: 'seller-1',
      category: 'FAKE_RECEIPT',
      description: 'No INR received in bank account.',
    });

    await disputes.resolveDispute({
      disputeId: dispute.id,
      order,
      adminUserId: 'super-1',
      adminRole: 'SUPER_ADMIN',
      resolutionCode: 'REFUND_TO_SELLER',
      reason: 'Buyer failed to provide valid UTR',
      idempotencyKey: 'res-refund',
    });

    expect(order.status).toBe('REFUNDED');
    expect(ledger.getBalance('seller-1', 'USDT').availableMicros).toBe(100_00000000n);
    expect(ledger.getBalance('seller-1', 'USDT').lockedMicros).toBe(0n);
    expect(ledger.reconcile()).toEqual([]);
  });
});
