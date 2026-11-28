import { isSupportedAssetNetwork } from '@ramp-flow/config';
import {
  type CustodyProvider,
  type RawWebhookInput,
  WebhookEventProcessor,
  assertSupportedAssetNetwork,
} from '@ramp-flow/custody';
import { LedgerEngine } from '@ramp-flow/ledger';
import type { AssetSymbol, NetworkCode, OperationStatus } from '@ramp-flow/types';

export interface WithdrawalLimits {
  minAmount: number;
  maxPerTxAmount: number;
  dailyLimitAmount: number;
}

export interface WithdrawalRecord {
  id: string;
  userId: string;
  asset: AssetSymbol;
  network: NetworkCode;
  destinationAddress: string;
  amount: number;
  status: OperationStatus;
  idempotencyKey: string;
  providerReference: string | null;
  txHash: string | null;
}

export interface DepositRecord {
  providerReference: string;
  userId: string;
  asset: AssetSymbol;
  network: NetworkCode;
  amount: number;
  status: OperationStatus;
  confirmations: number;
  txHash: string;
}

export interface DeadLetterEntry {
  eventId: string;
  attempts: number;
  lastError: string;
  status: 'RETRYING' | 'DEAD_LETTER';
}

function toMicros(amount: number): bigint {
  return BigInt(Math.round(amount * 1e8));
}

export function validateDestinationAddress(network: NetworkCode, address: string): boolean {
  const trimmed = address.trim();
  if (network === 'TRON') {
    return /^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(trimmed);
  }
  return /^0x[a-fA-F0-9]{40}$/.test(trimmed);
}

/**
 * Server-authoritative Withdrawals & Deposits Engine with idempotency,
 * address/network validation, limits, replay-safe webhooks, and dead-letter tracking.
 */
export class TransfersEngine {
  private readonly withdrawalsByIdempotency = new Map<string, WithdrawalRecord>();
  private readonly withdrawalsById = new Map<string, WithdrawalRecord>();
  private readonly depositsByRef = new Map<string, DepositRecord>();
  private readonly deadLetters = new Map<string, DeadLetterEntry>();
  private readonly webhookProcessor = new WebhookEventProcessor();
  private wdSeq = 0;

  constructor(
    private readonly ledger: LedgerEngine,
    private readonly custody: CustodyProvider,
    private readonly limits: WithdrawalLimits = {
      minAmount: 10,
      maxPerTxAmount: 10_000,
      dailyLimitAmount: 25_000,
    },
  ) {}

  getWithdrawal(id: string): WithdrawalRecord | undefined {
    return this.withdrawalsById.get(id);
  }

  getDeposit(providerReference: string): DepositRecord | undefined {
    return this.depositsByRef.get(providerReference);
  }

  getDeadLetters(): DeadLetterEntry[] {
    return Array.from(this.deadLetters.values());
  }

  async requestWithdrawal(params: {
    userId: string;
    asset: AssetSymbol;
    network: NetworkCode;
    destinationAddress: string;
    amount: number;
    idempotencyKey: string;
    stepUpConfirmed: boolean;
    dailyUsedAmount?: number;
  }): Promise<WithdrawalRecord> {
    if (!params.stepUpConfirmed) {
      throw new Error('Step-up confirmation is required for withdrawals');
    }
    if (!params.idempotencyKey.trim()) {
      throw new Error('idempotencyKey is required');
    }

    const existing = this.withdrawalsByIdempotency.get(params.idempotencyKey);
    if (existing) {
      if (existing.userId !== params.userId) {
        throw new Error('Unauthorized idempotency key');
      }
      return existing;
    }

    if (!isSupportedAssetNetwork(params.asset, params.network)) {
      throw new Error(`Unsupported destination network: ${params.asset} on ${params.network}`);
    }
    if (!validateDestinationAddress(params.network, params.destinationAddress)) {
      throw new Error(`Invalid destination address for ${params.network}`);
    }
    if (params.amount < this.limits.minAmount) {
      throw new Error(`Minimum withdrawal is ${this.limits.minAmount} ${params.asset}`);
    }
    if (params.amount > this.limits.maxPerTxAmount) {
      throw new Error(`Exceeds per-transaction limit of ${this.limits.maxPerTxAmount}`);
    }
    if ((params.dailyUsedAmount ?? 0) + params.amount > this.limits.dailyLimitAmount) {
      throw new Error(`Exceeds daily withdrawal limit of ${this.limits.dailyLimitAmount}`);
    }

    const { availableCode, lockedCode } = this.ledger.provisionUserAccounts(
      params.userId,
      params.asset,
    );
    const amountMicros = toMicros(params.amount);

    this.wdSeq += 1;
    const wdId = `wd_${this.wdSeq}`;

    await this.ledger.postJournal({
      referenceType: 'WITHDRAWAL_REQUEST',
      referenceId: wdId,
      idempotencyKey: `wd_lock:${params.idempotencyKey}`,
      description: `Lock withdrawal ${wdId}`,
      entries: [
        { accountCode: availableCode, direction: 'DEBIT', amountMicros, asset: params.asset },
        { accountCode: lockedCode, direction: 'CREDIT', amountMicros, asset: params.asset },
      ],
    });

    const record: WithdrawalRecord = {
      id: wdId,
      userId: params.userId,
      asset: params.asset,
      network: params.network,
      destinationAddress: params.destinationAddress.trim(),
      amount: params.amount,
      status: 'SCREENING',
      idempotencyKey: params.idempotencyKey,
      providerReference: null,
      txHash: null,
    };
    this.withdrawalsByIdempotency.set(params.idempotencyKey, record);
    this.withdrawalsById.set(wdId, record);
    return record;
  }

  async approveAndSubmitWithdrawal(params: {
    withdrawalId: string;
    providerWalletRef: string;
  }): Promise<WithdrawalRecord> {
    const wd = this.withdrawalsById.get(params.withdrawalId);
    if (!wd) {
      throw new Error(`Withdrawal not found: ${params.withdrawalId}`);
    }
    if (wd.status !== 'SCREENING' && wd.status !== 'APPROVED') {
      throw new Error(`Withdrawal cannot be submitted in status ${wd.status}`);
    }

    const submitted = await this.custody.submitWithdrawal({
      providerWalletRef: params.providerWalletRef,
      asset: wd.asset,
      network: wd.network,
      destinationAddress: wd.destinationAddress,
      amount: wd.amount.toFixed(6),
      idempotencyKey: wd.idempotencyKey,
    });

    wd.status = 'SUBMITTED';
    wd.providerReference = submitted.providerReference;
    wd.txHash = submitted.txHash;
    return wd;
  }

  async finalizeWithdrawalFailure(params: {
    withdrawalId: string;
    reason: string;
  }): Promise<WithdrawalRecord> {
    const wd = this.withdrawalsById.get(params.withdrawalId);
    if (!wd) {
      throw new Error(`Withdrawal not found: ${params.withdrawalId}`);
    }
    if (wd.status === 'CONFIRMED' || wd.status === 'REVERSED') {
      return wd;
    }

    const { availableCode, lockedCode } = this.ledger.provisionUserAccounts(wd.userId, wd.asset);
    const amountMicros = toMicros(wd.amount);

    await this.ledger.postJournal({
      referenceType: 'WITHDRAWAL_REVERSAL',
      referenceId: wd.id,
      idempotencyKey: `wd_reverse:${wd.id}`,
      description: params.reason,
      entries: [
        { accountCode: lockedCode, direction: 'DEBIT', amountMicros, asset: wd.asset },
        { accountCode: availableCode, direction: 'CREDIT', amountMicros, asset: wd.asset },
      ],
    });

    wd.status = 'REVERSED';
    return wd;
  }

  async handleDepositWebhook(params: {
    userId: string;
    rawWebhook: RawWebhookInput;
  }): Promise<{ deduplicated: boolean; deposit: DepositRecord }> {
    let deposit!: DepositRecord;
    const result = await this.webhookProcessor.process(
      this.custody,
      params.rawWebhook,
      async (event) => {
        assertSupportedAssetNetwork(event.asset, event.network);
        const amount = Number(event.amount);
        const mappedStatus: OperationStatus =
          event.status === 'CONFIRMED'
            ? 'CONFIRMED'
            : event.status === 'FAILED'
              ? 'FAILED'
              : 'CONFIRMING';

        deposit = {
          providerReference: event.providerReference,
          userId: params.userId,
          asset: event.asset,
          network: event.network,
          amount,
          status: mappedStatus,
          confirmations: event.confirmations,
          txHash: event.txHash,
        };
        this.depositsByRef.set(event.providerReference, deposit);

        if (mappedStatus === 'CONFIRMED') {
          const { availableCode } = this.ledger.provisionUserAccounts(params.userId, event.asset);
          const settlementCode = this.ledger.provisionPlatformAccount(
            event.asset,
            'PROVIDER_SETTLEMENT',
          );
          const amountMicros = toMicros(amount);
          await this.ledger.postJournal({
            referenceType: 'DEPOSIT_CONFIRMED',
            referenceId: event.providerReference,
            idempotencyKey: `dep_credit:${event.providerReference}`,
            description: `Confirmed deposit ${event.txHash}`,
            entries: [
              { accountCode: settlementCode, direction: 'DEBIT', amountMicros, asset: event.asset },
              { accountCode: availableCode, direction: 'CREDIT', amountMicros, asset: event.asset },
            ],
          });
        }
      },
    );

    const resolvedDeposit = deposit ?? this.depositsByRef.get(result.event.providerReference);
    if (!resolvedDeposit) {
      throw new Error(`Deposit record missing for ${result.event.providerReference}`);
    }

    return {
      deduplicated: result.deduplicated,
      deposit: resolvedDeposit,
    };
  }

  recordRetryFailure(eventId: string, errorMessage: string, maxRetries = 3): DeadLetterEntry {
    const prev = this.deadLetters.get(eventId);
    const attempts = (prev?.attempts ?? 0) + 1;
    const entry: DeadLetterEntry = {
      eventId,
      attempts,
      lastError: errorMessage,
      status: attempts >= maxRetries ? 'DEAD_LETTER' : 'RETRYING',
    };
    this.deadLetters.set(eventId, entry);
    return entry;
  }
}
