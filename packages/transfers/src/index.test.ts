import { describe, expect, it } from 'vitest';
import { MockCustodyProvider } from '@ramp-flow/custody';
import { LedgerEngine } from '@ramp-flow/ledger';
import { TransfersEngine, validateDestinationAddress } from './index';

async function setupEngine(seedUsdt = 500_00000000n) {
  const ledger = new LedgerEngine();
  const custody = new MockCustodyProvider();
  const { availableCode } = ledger.provisionUserAccounts('user-1', 'USDT');
  const settlementCode = ledger.provisionPlatformAccount('USDT', 'PROVIDER_SETTLEMENT');

  if (seedUsdt > 0n) {
    await ledger.postJournal({
      referenceType: 'DEPOSIT',
      referenceId: 'seed',
      idempotencyKey: 'seed-1',
      description: 'Seed balance',
      entries: [
        { accountCode: settlementCode, direction: 'DEBIT', amountMicros: seedUsdt, asset: 'USDT' },
        { accountCode: availableCode, direction: 'CREDIT', amountMicros: seedUsdt, asset: 'USDT' },
      ],
    });
  }
  return { ledger, custody, transfers: new TransfersEngine(ledger, custody) };
}

describe('TransfersEngine withdrawals, deposits, and replay safety', () => {
  it('validates TRON and EVM addresses and blocks unsupported destination networks', async () => {
    expect(validateDestinationAddress('TRON', 'T9yD14Nj9j7xAB4dbGeiX9h8unkKHxuWwb')).toBe(true);
    expect(validateDestinationAddress('TRON', '0x1234')).toBe(false);
    expect(
      validateDestinationAddress('POLYGON', '0x742d35Cc6634C0532925a3b844Bc454e4438f44e'),
    ).toBe(true);

    const { transfers } = await setupEngine();
    await expect(
      transfers.requestWithdrawal({
        userId: 'user-1',
        asset: 'USDC',
        network: 'TRON',
        destinationAddress: 'T9yD14Nj9j7xAB4dbGeiX9h8unkKHxuWwb',
        amount: 50,
        idempotencyKey: 'wd-bad-net',
        stepUpConfirmed: true,
      }),
    ).rejects.toThrow('Unsupported destination network');
  });

  it('deduplicates duplicate withdrawal requests and prevents concurrent over-withdrawal', async () => {
    const { ledger, transfers } = await setupEngine(100_00000000n);

    const w1 = await transfers.requestWithdrawal({
      userId: 'user-1',
      asset: 'USDT',
      network: 'POLYGON',
      destinationAddress: '0x742d35Cc6634C0532925a3b844Bc454e4438f44e',
      amount: 60,
      idempotencyKey: 'wd-idem-1',
      stepUpConfirmed: true,
    });
    const w1Dup = await transfers.requestWithdrawal({
      userId: 'user-1',
      asset: 'USDT',
      network: 'POLYGON',
      destinationAddress: '0x742d35Cc6634C0532925a3b844Bc454e4438f44e',
      amount: 60,
      idempotencyKey: 'wd-idem-1',
      stepUpConfirmed: true,
    });

    expect(w1Dup.id).toBe(w1.id);
    expect(ledger.getBalance('user-1', 'USDT').availableMicros).toBe(40_00000000n);

    // Concurrent attempt for another 60 USDT must fail (only 40 available)
    await expect(
      transfers.requestWithdrawal({
        userId: 'user-1',
        asset: 'USDT',
        network: 'POLYGON',
        destinationAddress: '0x742d35Cc6634C0532925a3b844Bc454e4438f44e',
        amount: 60,
        idempotencyKey: 'wd-idem-2',
        stepUpConfirmed: true,
      }),
    ).rejects.toThrow('Insufficient available balance');

    // Reversal unlocks funds back to available
    await transfers.finalizeWithdrawalFailure({ withdrawalId: w1.id, reason: 'Provider rejected' });
    expect(ledger.getBalance('user-1', 'USDT').availableMicros).toBe(100_00000000n);
    expect(ledger.reconcile()).toEqual([]);
  });

  it('handles deposit webhooks replay-safely and moves repeated failures to DEAD_LETTER', async () => {
    const { ledger, custody, transfers } = await setupEngine(0n);

    const pendingHook = custody.createSimulatedDepositWebhook({
      eventId: 'evt-dep-pending',
      providerReference: 'dep-ref-100',
      asset: 'USDT',
      network: 'TRON',
      amount: '200.000000',
      status: 'PENDING',
    });
    const pendingRes = await transfers.handleDepositWebhook({
      userId: 'user-1',
      rawWebhook: pendingHook,
    });
    expect(pendingRes.deposit.status).toBe('CONFIRMING');
    expect(ledger.getBalance('user-1', 'USDT').availableMicros).toBe(0n);

    const confirmedHook = custody.createSimulatedDepositWebhook({
      eventId: 'evt-dep-confirmed',
      providerReference: 'dep-ref-100',
      asset: 'USDT',
      network: 'TRON',
      amount: '200.000000',
      status: 'CONFIRMED',
    });
    const first = await transfers.handleDepositWebhook({
      userId: 'user-1',
      rawWebhook: confirmedHook,
    });
    const replay = await transfers.handleDepositWebhook({
      userId: 'user-1',
      rawWebhook: confirmedHook,
    });

    expect(first.deduplicated).toBe(false);
    expect(replay.deduplicated).toBe(true);
    expect(ledger.getBalance('user-1', 'USDT').availableMicros).toBe(200_00000000n);
    expect(ledger.reconcile()).toEqual([]);

    expect(transfers.recordRetryFailure('evt-x', 'Timeout', 3).status).toBe('RETRYING');
    expect(transfers.recordRetryFailure('evt-x', 'Timeout', 3).status).toBe('RETRYING');
    expect(transfers.recordRetryFailure('evt-x', 'Timeout', 3).status).toBe('DEAD_LETTER');
  });
});
