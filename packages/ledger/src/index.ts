import type { AssetSymbol } from '@ramp-flow/types';

export type LedgerDirection = 'DEBIT' | 'CREDIT';
export type LedgerAccountType =
  | 'USER_AVAILABLE'
  | 'USER_LOCKED'
  | 'ESCROW'
  | 'FEE_REVENUE'
  | 'PROVIDER_SETTLEMENT'
  | 'SUSPENSE'
  | 'ADJUSTMENT';

export interface LedgerAccount {
  accountCode: string;
  ownerUserId: string | null;
  asset: AssetSymbol;
  accountType: LedgerAccountType;
}

export interface JournalEntryInput {
  accountCode: string;
  direction: LedgerDirection;
  /**
   * Amount in integer micro-units (1e-8 precision) to avoid floating-point drift.
   */
  amountMicros: bigint;
  asset: AssetSymbol;
}

export interface PostJournalInput {
  referenceType: string;
  referenceId: string;
  idempotencyKey: string;
  description: string;
  entries: readonly JournalEntryInput[];
}

export interface PostedJournal {
  id: string;
  idempotencyKey: string;
  referenceType: string;
  referenceId: string;
  description: string;
  entries: readonly JournalEntryInput[];
}

export interface BalanceProjection {
  availableMicros: bigint;
  lockedMicros: bigint;
  pendingMicros: bigint;
}

export interface EscrowLockRecord {
  orderId: string;
  sellerId: string;
  asset: AssetSymbol;
  quantityMicros: bigint;
  status: 'LOCKED' | 'RELEASED' | 'UNLOCKED' | 'DISPUTED';
}

export interface ReconciliationException {
  userId: string;
  asset: AssetSymbol;
  balanceAvailable: bigint;
  ledgerAvailable: bigint;
  balanceLocked: bigint;
  ledgerLocked: bigint;
}

/**
 * Deterministic, atomic double-entry ledger engine with idempotency,
 * balance projection enforcement, escrow locking, and reconciliation.
 */
export class LedgerEngine {
  private readonly accounts = new Map<string, LedgerAccount>();
  private readonly journalsByIdempotency = new Map<string, PostedJournal>();
  private readonly balances = new Map<string, BalanceProjection>();
  private readonly escrowLocks = new Map<string, EscrowLockRecord>();
  private mutex: Promise<void> = Promise.resolve();
  private journalSeq = 0;

  private balanceKey(userId: string, asset: AssetSymbol): string {
    return `${userId}:${asset}`;
  }

  private async withLock<T>(fn: () => T): Promise<T> {
    let release!: () => void;
    const next = new Promise<void>((resolve) => {
      release = resolve;
    });
    const prev = this.mutex;
    this.mutex = next;
    await prev;
    try {
      return fn();
    } finally {
      release();
    }
  }

  provisionUserAccounts(userId: string, asset: AssetSymbol): {
    availableCode: string;
    lockedCode: string;
  } {
    const availableCode = `USER:${userId}:${asset}:AVAILABLE`;
    const lockedCode = `USER:${userId}:${asset}:LOCKED`;

    if (!this.accounts.has(availableCode)) {
      this.accounts.set(availableCode, {
        accountCode: availableCode,
        ownerUserId: userId,
        asset,
        accountType: 'USER_AVAILABLE',
      });
    }
    if (!this.accounts.has(lockedCode)) {
      this.accounts.set(lockedCode, {
        accountCode: lockedCode,
        ownerUserId: userId,
        asset,
        accountType: 'USER_LOCKED',
      });
    }
    const key = this.balanceKey(userId, asset);
    if (!this.balances.has(key)) {
      this.balances.set(key, {
        availableMicros: 0n,
        lockedMicros: 0n,
        pendingMicros: 0n,
      });
    }
    return { availableCode, lockedCode };
  }

  provisionPlatformAccount(asset: AssetSymbol, accountType: LedgerAccountType): string {
    const accountCode = `PLATFORM:${asset}:${accountType}`;
    if (!this.accounts.has(accountCode)) {
      this.accounts.set(accountCode, {
        accountCode,
        ownerUserId: null,
        asset,
        accountType,
      });
    }
    return accountCode;
  }

  getBalance(userId: string, asset: AssetSymbol): BalanceProjection {
    return (
      this.balances.get(this.balanceKey(userId, asset)) ?? {
        availableMicros: 0n,
        lockedMicros: 0n,
        pendingMicros: 0n,
      }
    );
  }

  getEscrowLock(orderId: string): EscrowLockRecord | undefined {
    return this.escrowLocks.get(orderId);
  }

  getJournalCount(): number {
    return this.journalsByIdempotency.size;
  }

  /**
   * Atomically posts a balanced journal. Rolls back all balance changes on any failure.
   */
  async postJournal(input: PostJournalInput): Promise<PostedJournal> {
    return this.withLock(() => this.postJournalSync(input));
  }

  private postJournalSync(input: PostJournalInput): PostedJournal {
    if (!input.idempotencyKey.trim()) {
      throw new Error('idempotencyKey is required');
    }

    const existing = this.journalsByIdempotency.get(input.idempotencyKey);
    if (existing) {
      const entriesMatch =
        existing.entries.length === input.entries.length &&
        existing.entries.every((entry, index) => {
          const candidate = input.entries[index];
          return (
            candidate !== undefined &&
            entry.accountCode === candidate.accountCode &&
            entry.direction === candidate.direction &&
            entry.amountMicros === candidate.amountMicros &&
            entry.asset === candidate.asset
          );
        });
      if (
        existing.referenceType !== input.referenceType ||
        existing.referenceId !== input.referenceId ||
        !entriesMatch
      ) {
        throw new Error('Idempotency key reused with a different journal request');
      }
      return existing;
    }

    if (input.entries.length < 2) {
      throw new Error('Journal must have at least 2 entries');
    }

    // Verify per-asset debits == credits before mutating any state.
    const totalsByAsset = new Map<AssetSymbol, { debits: bigint; credits: bigint }>();
    for (const entry of input.entries) {
      if (entry.amountMicros <= 0n) {
        throw new Error('Ledger entry amount must be positive');
      }
      const acct = this.accounts.get(entry.accountCode);
      if (!acct) {
        throw new Error(`Ledger account not found: ${entry.accountCode}`);
      }
      if (acct.asset !== entry.asset) {
        throw new Error(`Account ${entry.accountCode} asset mismatch`);
      }
      const totals = totalsByAsset.get(entry.asset) ?? { debits: 0n, credits: 0n };
      if (entry.direction === 'DEBIT') {
        totals.debits += entry.amountMicros;
      } else {
        totals.credits += entry.amountMicros;
      }
      totalsByAsset.set(entry.asset, totals);
    }

    for (const [asset, totals] of totalsByAsset.entries()) {
      if (totals.debits !== totals.credits) {
        throw new Error(`Unbalanced journal for ${asset}: debits=${totals.debits} credits=${totals.credits}`);
      }
    }

    // Stage balance mutations and validate non-negative invariants before committing.
    const stagedBalances = new Map<string, BalanceProjection>();
    for (const entry of input.entries) {
      const acct = this.accounts.get(entry.accountCode);
      if (!acct || acct.ownerUserId === null) continue;

      const key = this.balanceKey(acct.ownerUserId, acct.asset);
      const current = stagedBalances.get(key) ?? { ...this.getBalance(acct.ownerUserId, acct.asset) };
      const delta = entry.direction === 'CREDIT' ? entry.amountMicros : -entry.amountMicros;

      if (acct.accountType === 'USER_AVAILABLE') {
        current.availableMicros += delta;
      } else if (acct.accountType === 'USER_LOCKED') {
        current.lockedMicros += delta;
      }

      if (current.availableMicros < 0n) {
        throw new Error(`Insufficient available balance for ${acct.ownerUserId}`);
      }
      if (current.lockedMicros < 0n) {
        throw new Error(`Insufficient locked balance for ${acct.ownerUserId}`);
      }
      stagedBalances.set(key, current);
    }

    // Commit staged balances and journal atomically.
    for (const [key, proj] of stagedBalances.entries()) {
      this.balances.set(key, proj);
    }

    this.journalSeq += 1;
    const journal: PostedJournal = {
      id: `jrn_${this.journalSeq}`,
      idempotencyKey: input.idempotencyKey,
      referenceType: input.referenceType,
      referenceId: input.referenceId,
      description: input.description,
      entries: [...input.entries],
    };
    this.journalsByIdempotency.set(input.idempotencyKey, journal);
    return journal;
  }

  async lockFundsForEscrow(params: {
    sellerId: string;
    asset: AssetSymbol;
    orderId: string;
    quantityMicros: bigint;
    idempotencyKey: string;
  }): Promise<PostedJournal> {
    return this.withLock(() => {
      const existingLock = this.escrowLocks.get(params.orderId);
      const existingJournal = this.journalsByIdempotency.get(params.idempotencyKey);
      if (existingLock) {
        if (!existingJournal) {
          throw new Error(`Escrow lock already exists for order ${params.orderId}`);
        }

        const sameLockRequest =
          existingLock.sellerId === params.sellerId &&
          existingLock.asset === params.asset &&
          existingLock.quantityMicros === params.quantityMicros &&
          existingJournal.referenceType === 'ORDER_ESCROW_LOCK' &&
          existingJournal.referenceId === params.orderId;
        if (sameLockRequest) {
          return existingJournal;
        }
        throw new Error('Idempotency key reused with a different escrow lock request');
      }

      const { availableCode, lockedCode } = this.provisionUserAccounts(params.sellerId, params.asset);
      const journal = this.postJournalSync({
        referenceType: 'ORDER_ESCROW_LOCK',
        referenceId: params.orderId,
        idempotencyKey: params.idempotencyKey,
        description: `Lock escrow for order ${params.orderId}`,
        entries: [
          {
            accountCode: availableCode,
            direction: 'DEBIT',
            amountMicros: params.quantityMicros,
            asset: params.asset,
          },
          {
            accountCode: lockedCode,
            direction: 'CREDIT',
            amountMicros: params.quantityMicros,
            asset: params.asset,
          },
        ],
      });

      this.escrowLocks.set(params.orderId, {
        orderId: params.orderId,
        sellerId: params.sellerId,
        asset: params.asset,
        quantityMicros: params.quantityMicros,
        status: 'LOCKED',
      });
      return journal;
    });
  }

  async unlockEscrowFunds(params: {
    orderId: string;
    idempotencyKey: string;
    reason?: string;
  }): Promise<PostedJournal> {
    return this.withLock(() => {
      const lock = this.escrowLocks.get(params.orderId);
      if (!lock) {
        throw new Error(`Escrow lock not found for order ${params.orderId}`);
      }
      if (lock.status !== 'LOCKED') {
        throw new Error(`Escrow lock for order ${params.orderId} is ${lock.status}`);
      }

      const { availableCode, lockedCode } = this.provisionUserAccounts(lock.sellerId, lock.asset);
      const journal = this.postJournalSync({
        referenceType: 'ORDER_ESCROW_UNLOCK',
        referenceId: params.orderId,
        idempotencyKey: params.idempotencyKey,
        description: params.reason ?? `Unlock escrow for order ${params.orderId}`,
        entries: [
          {
            accountCode: lockedCode,
            direction: 'DEBIT',
            amountMicros: lock.quantityMicros,
            asset: lock.asset,
          },
          {
            accountCode: availableCode,
            direction: 'CREDIT',
            amountMicros: lock.quantityMicros,
            asset: lock.asset,
          },
        ],
      });

      this.escrowLocks.set(params.orderId, {
        ...lock,
        status: 'UNLOCKED',
      });
      return journal;
    });
  }

  /**
   * Reconciles all user balance projections against posted ledger entries.
   */
  reconcile(): ReconciliationException[] {
    const ledgerTotals = new Map<string, { available: bigint; locked: bigint; userId: string; asset: AssetSymbol }>();

    for (const journal of this.journalsByIdempotency.values()) {
      for (const entry of journal.entries) {
        const acct = this.accounts.get(entry.accountCode);
        if (!acct || acct.ownerUserId === null) continue;
        const key = this.balanceKey(acct.ownerUserId, acct.asset);
        const rec = ledgerTotals.get(key) ?? {
          available: 0n,
          locked: 0n,
          userId: acct.ownerUserId,
          asset: acct.asset,
        };
        const delta = entry.direction === 'CREDIT' ? entry.amountMicros : -entry.amountMicros;
        if (acct.accountType === 'USER_AVAILABLE') {
          rec.available += delta;
        } else if (acct.accountType === 'USER_LOCKED') {
          rec.locked += delta;
        }
        ledgerTotals.set(key, rec);
      }
    }

    const exceptions: ReconciliationException[] = [];
    for (const [key, proj] of this.balances.entries()) {
      const [userId, asset] = key.split(':') as [string, AssetSymbol];
      const ledger = ledgerTotals.get(key) ?? {
        available: 0n,
        locked: 0n,
        userId,
        asset,
      };
      if (proj.availableMicros !== ledger.available || proj.lockedMicros !== ledger.locked) {
        exceptions.push({
          userId,
          asset,
          balanceAvailable: proj.availableMicros,
          ledgerAvailable: ledger.available,
          balanceLocked: proj.lockedMicros,
          ledgerLocked: ledger.locked,
        });
      }
    }
    return exceptions;
  }
}
