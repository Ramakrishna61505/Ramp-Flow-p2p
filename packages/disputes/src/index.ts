import { LedgerEngine } from '@ramp-flow/ledger';
import type { OrderRecord } from '@ramp-flow/orders';
import type { AdminRole } from '@ramp-flow/types';

export type DisputeStatus = 'OPEN' | 'UNDER_REVIEW' | 'RESOLVED' | 'ESCALATED' | 'CLOSED';
export type DisputeResolutionCode = 'RELEASE_TO_BUYER' | 'REFUND_TO_SELLER';

export interface DisputeRecord {
  id: string;
  orderId: string;
  openedBy: string;
  status: DisputeStatus;
  category: string;
  description: string;
  resolutionCode: DisputeResolutionCode | null;
  resolutionReason: string | null;
  resolvedBy: string | null;
}

export interface DisputeMessageRecord {
  id: string;
  disputeId: string;
  senderUserId: string;
  isInternalNote: boolean;
  body: string;
  evidenceObjectPath: string | null;
}

export interface DisputeAuditRecord {
  actorUserId: string;
  action: 'CREATE' | 'UPDATE' | 'DISPUTE_RESOLUTION';
  targetId: string;
  reason: string;
}

function toMicros(amount: number): bigint {
  return BigInt(Math.round(amount * 1e8));
}

/**
 * Server-authoritative Dispute & Evidence Engine.
 * Enforces locked escrow during review, internal-note isolation, and SUPER_ADMIN-only financial resolution.
 */
export class DisputeEngine {
  private readonly disputes = new Map<string, DisputeRecord>();
  private readonly messages: DisputeMessageRecord[] = [];
  private readonly auditLogs: DisputeAuditRecord[] = [];
  private disputeSeq = 0;
  private messageSeq = 0;

  constructor(private readonly ledger: LedgerEngine) {}

  getAuditLogs(): readonly DisputeAuditRecord[] {
    return this.auditLogs;
  }

  openDispute(params: {
    order: OrderRecord;
    actorUserId: string;
    category: string;
    description: string;
  }): DisputeRecord {
    const { order, actorUserId, category, description } = params;
    if (order.buyerId !== actorUserId && order.sellerId !== actorUserId) {
      throw new Error('Only order participants can open a dispute');
    }
    if (order.status !== 'PAYMENT_CLAIMED' && order.status !== 'SELLER_CONFIRMATION_PENDING') {
      throw new Error(`Dispute can only be opened after payment claim (status=${order.status})`);
    }

    order.status = 'DISPUTED';
    this.disputeSeq += 1;
    const dispute: DisputeRecord = {
      id: `dsp_${this.disputeSeq}`,
      orderId: order.id,
      openedBy: actorUserId,
      status: 'OPEN',
      category: category.trim(),
      description: description.trim(),
      resolutionCode: null,
      resolutionReason: null,
      resolvedBy: null,
    };
    this.disputes.set(dispute.id, dispute);
    this.auditLogs.push({
      actorUserId,
      action: 'CREATE',
      targetId: dispute.id,
      reason: category.trim(),
    });
    return dispute;
  }

  addMessage(params: {
    disputeId: string;
    order: OrderRecord;
    senderUserId: string;
    adminRole: AdminRole | null;
    isInternalNote: boolean;
    body: string;
    evidenceObjectPath?: string | null;
  }): DisputeMessageRecord {
    const dispute = this.disputes.get(params.disputeId);
    if (!dispute) {
      throw new Error(`Dispute not found: ${params.disputeId}`);
    }
    const isAdmin = params.adminRole !== null;
    if (params.isInternalNote && !isAdmin) {
      throw new Error('Only admins can post internal notes');
    }
    if (
      !isAdmin &&
      params.order.buyerId !== params.senderUserId &&
      params.order.sellerId !== params.senderUserId
    ) {
      throw new Error('Unauthorized to post in this dispute');
    }

    this.messageSeq += 1;
    const msg: DisputeMessageRecord = {
      id: `dmsg_${this.messageSeq}`,
      disputeId: dispute.id,
      senderUserId: params.senderUserId,
      isInternalNote: params.isInternalNote,
      body: params.body.trim(),
      evidenceObjectPath: params.evidenceObjectPath ?? null,
    };
    this.messages.push(msg);

    if (isAdmin) {
      this.auditLogs.push({
        actorUserId: params.senderUserId,
        action: 'UPDATE',
        targetId: dispute.id,
        reason: params.isInternalNote ? 'Added internal note' : 'Posted admin message',
      });
    }
    return msg;
  }

  listVisibleMessages(params: { disputeId: string; isAdmin: boolean }): DisputeMessageRecord[] {
    return this.messages.filter(
      (m) => m.disputeId === params.disputeId && (params.isAdmin || !m.isInternalNote),
    );
  }

  async resolveDispute(params: {
    disputeId: string;
    order: OrderRecord;
    adminUserId: string;
    adminRole: AdminRole | null;
    resolutionCode: DisputeResolutionCode;
    reason: string;
    idempotencyKey: string;
  }): Promise<DisputeRecord> {
    if (params.adminRole !== 'SUPER_ADMIN') {
      throw new Error('SUPER_ADMIN permission required for financial dispute resolution');
    }
    if (!params.reason.trim()) {
      throw new Error('Resolution reason is mandatory');
    }

    const dispute = this.disputes.get(params.disputeId);
    if (!dispute || dispute.status === 'RESOLVED' || dispute.status === 'CLOSED') {
      throw new Error('Dispute not found or already resolved');
    }
    if (params.order.status !== 'DISPUTED') {
      throw new Error('Order is not in DISPUTED state');
    }

    const { lockedCode: sellerLockedCode, availableCode: sellerAvailCode } =
      this.ledger.provisionUserAccounts(params.order.sellerId, params.order.asset);
    const { availableCode: buyerAvailCode } = this.ledger.provisionUserAccounts(
      params.order.buyerId,
      params.order.asset,
    );
    const feeAccountCode = this.ledger.provisionPlatformAccount(params.order.asset, 'FEE_REVENUE');
    const totalMicros = toMicros(params.order.quantity);

    if (params.resolutionCode === 'RELEASE_TO_BUYER') {
      const feeMicros = toMicros(params.order.buyerFee);
      const netMicros = totalMicros - feeMicros;
      await this.ledger.postJournal({
        referenceType: 'DISPUTE_RESOLUTION',
        referenceId: dispute.id,
        idempotencyKey: `dispute:${params.idempotencyKey}`,
        description: params.reason.trim(),
        entries: [
          {
            accountCode: sellerLockedCode,
            direction: 'DEBIT',
            amountMicros: totalMicros,
            asset: params.order.asset,
          },
          {
            accountCode: buyerAvailCode,
            direction: 'CREDIT',
            amountMicros: netMicros,
            asset: params.order.asset,
          },
          ...(feeMicros > 0n
            ? [
                {
                  accountCode: feeAccountCode,
                  direction: 'CREDIT' as const,
                  amountMicros: feeMicros,
                  asset: params.order.asset,
                },
              ]
            : []),
        ],
      });
      params.order.status = 'COMPLETED';
    } else {
      await this.ledger.postJournal({
        referenceType: 'DISPUTE_RESOLUTION',
        referenceId: dispute.id,
        idempotencyKey: `dispute:${params.idempotencyKey}`,
        description: params.reason.trim(),
        entries: [
          {
            accountCode: sellerLockedCode,
            direction: 'DEBIT',
            amountMicros: totalMicros,
            asset: params.order.asset,
          },
          {
            accountCode: sellerAvailCode,
            direction: 'CREDIT',
            amountMicros: totalMicros,
            asset: params.order.asset,
          },
        ],
      });
      params.order.status = 'REFUNDED';
    }

    dispute.status = 'RESOLVED';
    dispute.resolutionCode = params.resolutionCode;
    dispute.resolutionReason = params.reason.trim();
    dispute.resolvedBy = params.adminUserId;

    this.auditLogs.push({
      actorUserId: params.adminUserId,
      action: 'DISPUTE_RESOLUTION',
      targetId: dispute.id,
      reason: params.reason.trim(),
    });

    return dispute;
  }
}
