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

  it('rejects reusing a journal key for a different financial request', async () => {
    const ledger = new LedgerEngine();
    const { availableCode } = ledger.provisionUserAccounts('seller-1', 'USDT');
    const settlementCode = ledger.provisionPlatformAccount('USDT', 'PROVIDER_SETTLEMENT');
    const deposit = {
      referenceType: 'DEPOSIT',
      referenceId: 'dep-idempotency',
      idempotencyKey: 'deposit-idempotency-key',
      description: 'Seed seller funds',
      entries: [
        {
          accountCode: settlementCode,
          direction: 'DEBIT' as const,
          amountMicros: 500n,
          asset: 'USDT' as const,
        },
        {
          accountCode: availableCode,
          direction: 'CREDIT' as const,
          amountMicros: 500n,
          asset: 'USDT' as const,
        },
      ],
    };

    await ledger.postJournal(deposit);

    await expect(
      ledger.postJournal({
        ...deposit,
        entries: deposit.entries.map((entry) => ({ ...entry, amountMicros: 600n })),
      }),
    ).rejects.toThrow('Idempotency key reused with a different journal request');

    expect(ledger.getBalance('seller-1', 'USDT').availableMicros).toBe(500n);
    expect(ledger.getJournalCount()).toBe(1);
  });

  it('rejects changing the quantity for an already locked order', async () => {
    const ledger = new LedgerEngine();
    const { availableCode } = ledger.provisionUserAccounts('seller-1', 'USDT');
    const settlementCode = ledger.provisionPlatformAccount('USDT', 'PROVIDER_SETTLEMENT');

    await ledger.postJournal({
      referenceType: 'DEPOSIT',
      referenceId: 'dep-lock-idempotency',
      idempotencyKey: 'deposit-lock-idempotency',
      description: 'Seed seller funds',
      entries: [
        { accountCode: settlementCode, direction: 'DEBIT', amountMicros: 1000n, asset: 'USDT' },
        { accountCode: availableCode, direction: 'CREDIT', amountMicros: 1000n, asset: 'USDT' },
      ],
    });
    const lock = await ledger.lockFundsForEscrow({
      sellerId: 'seller-1',
      asset: 'USDT',
      orderId: 'order-idempotency',
      quantityMicros: 100n,
      idempotencyKey: 'lock-idempotency-key',
    });

    const lockRetry = await ledger.lockFundsForEscrow({
      sellerId: 'seller-1',
      asset: 'USDT',
      orderId: 'order-idempotency',
      quantityMicros: 100n,
      idempotencyKey: 'lock-idempotency-key',
    });

    expect(lockRetry.id).toBe(lock.id);

    await expect(
      ledger.lockFundsForEscrow({
        sellerId: 'seller-1',
        asset: 'USDT',
        orderId: 'order-idempotency',
        quantityMicros: 200n,
        idempotencyKey: 'lock-idempotency-key',
      }),
    ).rejects.toThrow('Idempotency key reused with a different escrow lock request');

    expect(ledger.getBalance('seller-1', 'USDT')).toEqual({
      availableMicros: 900n,
      lockedMicros: 100n,
      pendingMicros: 0n,
    });
    expect(ledger.getEscrowLock('order-idempotency')?.quantityMicros).toBe(100n);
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
