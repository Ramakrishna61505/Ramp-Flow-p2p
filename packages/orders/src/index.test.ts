import { describe, expect, it } from 'vitest';
import { LedgerEngine } from '@ramp-flow/ledger';
import type { MarketplaceAd } from '@ramp-flow/marketplace';
import { OrderEngine } from './index';

async function setupSeededSeller(amountUsdt: bigint) {
  const ledger = new LedgerEngine();
  const { availableCode } = ledger.provisionUserAccounts('seller-1', 'USDT');
  const settlementCode = ledger.provisionPlatformAccount('USDT', 'PROVIDER_SETTLEMENT');
  await ledger.postJournal({
    referenceType: 'DEPOSIT',
    referenceId: 'dep-seed',
    idempotencyKey: 'dep-seed-1',
    description: 'Seed seller balance',
    entries: [
      { accountCode: settlementCode, direction: 'DEBIT', amountMicros: amountUsdt, asset: 'USDT' },
      { accountCode: availableCode, direction: 'CREDIT', amountMicros: amountUsdt, asset: 'USDT' },
    ],
  });
  return ledger;
}

function makeAd(remainingQuantity = 100): MarketplaceAd {
  return {
    id: 'ad-1',
    ownerUserId: 'seller-1',
    ownerWalletName: 'crow_seller',
    side: 'SELL',
    asset: 'USDT',
    priceInr: 90,
    totalQuantity: 100,
    remainingQuantity,
    minFiatInr: 900,
    maxFiatInr: 9000,
    paymentWindowMin: 15,
    paymentMethodTypes: ['UPI'],
    status: 'ONLINE',
  };
}

describe('OrderEngine lifecycle & escrow invariants', () => {
  it('completes full P2P lifecycle: lock -> mark paid -> seller confirm -> settle + fee', async () => {
    const ledger = await setupSeededSeller(100_00000000n);
    const engine = new OrderEngine(ledger);
    const ad = makeAd(100);
    const t0 = 1_700_000_000_000;

    const order = await engine.createOrder({
      ad,
      takerUserId: 'buyer-1',
      quantity: 50,
      idempotencyKey: 'ord-key-1',
      buyerFeeBps: 50,
      nowMs: t0,
    });

    expect(order.status).toBe('AWAITING_PAYMENT');
    expect(ledger.getBalance('seller-1', 'USDT').availableMicros).toBe(50_00000000n);
    expect(ledger.getBalance('seller-1', 'USDT').lockedMicros).toBe(50_00000000n);

    // Reject duplicate payment claim
    engine.markPaymentMade({ orderId: order.id, actorUserId: 'buyer-1', nowMs: t0 + 60_000 });
    expect(() =>
      engine.markPaymentMade({ orderId: order.id, actorUserId: 'buyer-1', nowMs: t0 + 70_000 }),
    ).toThrow('Payment claim cannot be duplicated');

    // Reject non-seller confirmation
    await expect(
      engine.confirmPaymentReceived({
        orderId: order.id,
        actorUserId: 'buyer-1',
        idempotencyKey: 'settle-bad',
      }),
    ).rejects.toThrow('Only the seller can confirm payment receipt');

    // Seller confirms -> releases 49.75 USDT to buyer and 0.25 USDT to FEE_REVENUE
    const completed = await engine.confirmPaymentReceived({
      orderId: order.id,
      actorUserId: 'seller-1',
      idempotencyKey: 'settle-1',
      nowMs: t0 + 120_000,
    });

    expect(completed.status).toBe('COMPLETED');
    expect(ledger.getBalance('seller-1', 'USDT').lockedMicros).toBe(0n);
    expect(ledger.getBalance('buyer-1', 'USDT').availableMicros).toBe(49_75000000n);
    expect(engine.getOrderEvents(order.id).map((e) => e.eventType)).toEqual([
      'ORDER_CREATED',
      'PAYMENT_CLAIMED',
      'ORDER_COMPLETED',
    ]);
    expect(engine.getNotifications('buyer-1')).toHaveLength(1);
    expect(ledger.reconcile()).toEqual([]);
  });

  it('expiry unlocks escrow back to seller and never releases to buyer', async () => {
    const ledger = await setupSeededSeller(100_00000000n);
    const engine = new OrderEngine(ledger);
    const ad = makeAd(100);
    const t0 = 1_700_000_000_000;

    const order = await engine.createOrder({
      ad,
      takerUserId: 'buyer-1',
      quantity: 40,
      idempotencyKey: 'ord-exp-1',
      nowMs: t0,
    });

    const expired = await engine.expireOrder({
      orderId: order.id,
      ad,
      nowMs: t0 + 16 * 60_000,
    });

    expect(expired.status).toBe('EXPIRED');
    expect(ad.remainingQuantity).toBe(100);
    expect(ledger.getBalance('seller-1', 'USDT').availableMicros).toBe(100_00000000n);
    expect(ledger.getBalance('seller-1', 'USDT').lockedMicros).toBe(0n);
    expect(ledger.getBalance('buyer-1', 'USDT').availableMicros).toBe(0n);
    expect(ledger.reconcile()).toEqual([]);
  });

  it('prevents concurrent order creation from over-allocating seller balance', async () => {
    const ledger = await setupSeededSeller(100_00000000n);
    const engine = new OrderEngine(ledger);
    const ad = makeAd(100);

    const results = await Promise.allSettled([
      engine.createOrder({ ad, takerUserId: 'buyer-1', quantity: 80, idempotencyKey: 'c1' }),
      engine.createOrder({ ad, takerUserId: 'buyer-2', quantity: 80, idempotencyKey: 'c2' }),
    ]);

    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(results.filter((r) => r.status === 'rejected')).toHaveLength(1);
    expect(ledger.getBalance('seller-1', 'USDT').lockedMicros).toBe(80_00000000n);
    expect(ledger.reconcile()).toEqual([]);
  });
});
