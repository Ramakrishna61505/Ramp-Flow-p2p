import { describe, expect, it } from 'vitest';
import { LedgerEngine } from './index';

describe('LedgerEngine financial invariants', () => {
  it('rejects unbalanced journals and rolls back atomically', async () => {
    const ledger = new LedgerEngine();
    const { availableCode } = ledger.provisionUserAccounts('user-1', 'USDT');
    const settlementCode = ledger.provisionPlatformAccount('USDT', 'PROVIDER_SETTLEMENT');

    await expect(
      ledger.postJournal({
        referenceType: 'DEPOSIT',
        referenceId: 'dep-1',
        idempotencyKey: 'dep-unbalanced',
        description: 'Bad journal',
        entries: [
          { accountCode: settlementCode, direction: 'DEBIT', amountMicros: 100n, asset: 'USDT' },
          { accountCode: availableCode, direction: 'CREDIT', amountMicros: 99n, asset: 'USDT' },
        ],
      }),
    ).rejects.toThrow('Unbalanced journal');

    expect(ledger.getJournalCount()).toBe(0);
    expect(ledger.getBalance('user-1', 'USDT').availableMicros).toBe(0n);
  });

  it('prevents negative available balance and duplicate idempotency entries', async () => {
    const ledger = new LedgerEngine();
    const { availableCode } = ledger.provisionUserAccounts('seller-1', 'USDT');
    const settlementCode = ledger.provisionPlatformAccount('USDT', 'PROVIDER_SETTLEMENT');

    const j1 = await ledger.postJournal({
      referenceType: 'DEPOSIT',
      referenceId: 'dep-1',
      idempotencyKey: 'dep-key-1',
      description: 'Confirmed deposit',
      entries: [
        { accountCode: settlementCode, direction: 'DEBIT', amountMicros: 500_000000n, asset: 'USDT' },
        { accountCode: availableCode, direction: 'CREDIT', amountMicros: 500_000000n, asset: 'USDT' },
      ],
    });

    const j1Dup = await ledger.postJournal({
      referenceType: 'DEPOSIT',
      referenceId: 'dep-1',
      idempotencyKey: 'dep-key-1',
      description: 'Duplicate deposit webhook',
      entries: [
        { accountCode: settlementCode, direction: 'DEBIT', amountMicros: 500_000000n, asset: 'USDT' },
        { accountCode: availableCode, direction: 'CREDIT', amountMicros: 500_000000n, asset: 'USDT' },
      ],
    });

    expect(j1Dup.id).toBe(j1.id);
    expect(ledger.getJournalCount()).toBe(1);
    expect(ledger.getBalance('seller-1', 'USDT').availableMicros).toBe(500_000000n);

    await expect(
      ledger.lockFundsForEscrow({
        sellerId: 'seller-1',
        asset: 'USDT',
        orderId: 'order-too-big',
        quantityMicros: 600_000000n,
        idempotencyKey: 'lock-too-big',
      }),
    ).rejects.toThrow('Insufficient available balance');

    expect(ledger.getBalance('seller-1', 'USDT').availableMicros).toBe(500_000000n);
    expect(ledger.getBalance('seller-1', 'USDT').lockedMicros).toBe(0n);
  });

  it('prevents locked funds from being spent twice under concurrent order locks', async () => {
    const ledger = new LedgerEngine();
    const { availableCode } = ledger.provisionUserAccounts('seller-1', 'USDT');
    const settlementCode = ledger.provisionPlatformAccount('USDT', 'PROVIDER_SETTLEMENT');

    await ledger.postJournal({
      referenceType: 'DEPOSIT',
      referenceId: 'dep-1',
      idempotencyKey: 'dep-seed',
      description: 'Seed 100 USDT',
      entries: [
        { accountCode: settlementCode, direction: 'DEBIT', amountMicros: 100_000000n, asset: 'USDT' },
        { accountCode: availableCode, direction: 'CREDIT', amountMicros: 100_000000n, asset: 'USDT' },
      ],
    });

    const results = await Promise.allSettled([
      ledger.lockFundsForEscrow({
        sellerId: 'seller-1',
        asset: 'USDT',
        orderId: 'order-A',
        quantityMicros: 80_000000n,
        idempotencyKey: 'lock-A',
      }),
      ledger.lockFundsForEscrow({
        sellerId: 'seller-1',
        asset: 'USDT',
        orderId: 'order-B',
        quantityMicros: 80_000000n,
        idempotencyKey: 'lock-B',
      }),
    ]);

    const fulfilled = results.filter((r) => r.status === 'fulfilled');
    const rejected = results.filter((r) => r.status === 'rejected');

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect(ledger.getBalance('seller-1', 'USDT')).toEqual({
      availableMicros: 20_000000n,
      lockedMicros: 80_000000n,
      pendingMicros: 0n,
    });
    expect(ledger.reconcile()).toEqual([]);
  });

  it('unlocks escrow back to available and passes reconciliation', async () => {
    const ledger = new LedgerEngine();
    const { availableCode } = ledger.provisionUserAccounts('seller-1', 'USDC');
    const settlementCode = ledger.provisionPlatformAccount('USDC', 'PROVIDER_SETTLEMENT');

    await ledger.postJournal({
      referenceType: 'DEPOSIT',
      referenceId: 'dep-usdc',
      idempotencyKey: 'dep-usdc-1',
      description: 'Deposit 250 USDC',
      entries: [
        { accountCode: settlementCode, direction: 'DEBIT', amountMicros: 250_000000n, asset: 'USDC' },
        { accountCode: availableCode, direction: 'CREDIT', amountMicros: 250_000000n, asset: 'USDC' },
      ],
    });

    await ledger.lockFundsForEscrow({
      sellerId: 'seller-1',
      asset: 'USDC',
      orderId: 'order-1',
      quantityMicros: 100_000000n,
      idempotencyKey: 'lock-1',
    });

    await ledger.unlockEscrowFunds({
      orderId: 'order-1',
      idempotencyKey: 'unlock-1',
      reason: 'Order expired',
    });

    expect(ledger.getEscrowLock('order-1')?.status).toBe('UNLOCKED');
    expect(ledger.getBalance('seller-1', 'USDC')).toEqual({
      availableMicros: 250_000000n,
      lockedMicros: 0n,
      pendingMicros: 0n,
    });
    expect(ledger.reconcile()).toEqual([]);
  });
});
