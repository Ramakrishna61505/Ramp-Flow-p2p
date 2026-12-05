import { LedgerEngine } from '@ramp-flow/ledger';
import {
  type FeeConfigSnapshot,
  type MarketplaceAd,
  calculateOrderQuote,
  shouldAutoOfflineAd,
} from '@ramp-flow/marketplace';
import type { AssetSymbol, OrderStatus } from '@ramp-flow/types';

export interface OrderRecord {
  id: string;
  adId: string;
  buyerId: string;
  sellerId: string;
  asset: AssetSymbol;
  quantity: number;
  priceInr: number;
  grossFiatInr: number;
  buyerFee: number;
  sellerFee: number;
  feeSnapshot: FeeConfigSnapshot;
  paymentDeadlineMs: number;
  paymentClaimedAtMs: number | null;
  status: OrderStatus;
}

export interface OrderEventRecord {
  orderId: string;
  actorUserId: string;
  eventType: string;
  fromStatus: OrderStatus | null;
  toStatus: OrderStatus;
  createdAtMs: number;
}

export interface NotificationRecord {
  userId: string;
  type: string;
  orderId: string;
  message: string;
}

function toMicros(amount: number): bigint {
  return BigInt(Math.round(amount * 1e8));
}

/**
 * Server-authoritative P2P Order & Escrow Engine backed by LedgerEngine.
 */
export class OrderEngine {
  private readonly orders = new Map<string, OrderRecord>();
  private readonly adLocks = new Map<string, Promise<void>>();
  private readonly orderOperations = new Map<
    string,
    { fingerprint: string; result: Promise<OrderRecord> }
  >();
  private readonly settlementOperations = new Map<
    string,
    { idempotencyKey: string; result: Promise<OrderRecord> }
  >();
  private readonly completedSettlementKeys = new Map<string, string>();
  private readonly events: OrderEventRecord[] = [];
  private readonly notifications: NotificationRecord[] = [];
  private orderSeq = 0;

  constructor(private readonly ledger: LedgerEngine) {}

  private async withAdLock<T>(adId: string, operation: () => Promise<T>): Promise<T> {
    let release!: () => void;
    const current = new Promise<void>((resolve) => {
      release = resolve;
    });
    const previous = this.adLocks.get(adId) ?? Promise.resolve();
    this.adLocks.set(adId, current);
    await previous;

    try {
      return await operation();
    } finally {
      release();
      if (this.adLocks.get(adId) === current) {
        this.adLocks.delete(adId);
      }
    }
  }

  getOrder(orderId: string): OrderRecord | undefined {
    return this.orders.get(orderId);
  }

  getOrderEvents(orderId: string): readonly OrderEventRecord[] {
    return this.events.filter((e) => e.orderId === orderId);
  }

  getNotifications(userId: string): readonly NotificationRecord[] {
    return this.notifications.filter((n) => n.userId === userId);
  }

  async createOrder(params: {
    ad: MarketplaceAd;
    takerUserId: string;
    quantity: number;
    idempotencyKey: string;
    buyerFeeBps?: number;
    sellerFeeBps?: number;
    nowMs?: number;
  }): Promise<OrderRecord> {
    const idempotencyKey = params.idempotencyKey.trim();
    if (!idempotencyKey) {
      throw new Error('Idempotency key is required');
    }

    const fingerprint = JSON.stringify([params.ad.id, params.takerUserId, params.quantity]);
    const operationKey = JSON.stringify([params.takerUserId, idempotencyKey]);
    const existing = this.orderOperations.get(operationKey);
    if (existing) {
      if (existing.fingerprint !== fingerprint) {
        throw new Error('Idempotency key reused with a different order request');
      }
      return existing.result;
    }

    const operation = this.createOrderOnce({ ...params, idempotencyKey }, operationKey);
    this.orderOperations.set(operationKey, { fingerprint, result: operation });
    try {
      return await operation;
    } catch (error) {
      if (this.orderOperations.get(operationKey)?.result === operation) {
        this.orderOperations.delete(operationKey);
      }
      throw error;
    }
  }

  private createOrderOnce(
    params: {
      ad: MarketplaceAd;
      takerUserId: string;
      quantity: number;
      idempotencyKey: string;
      buyerFeeBps?: number;
      sellerFeeBps?: number;
      nowMs?: number;
    },
    operationKey: string,
  ): Promise<OrderRecord> {
    return this.withAdLock(params.ad.id, () => this.createOrderUnderAdLock(params, operationKey));
  }

  private async createOrderUnderAdLock(
    params: {
      ad: MarketplaceAd;
      takerUserId: string;
      quantity: number;
      idempotencyKey: string;
      buyerFeeBps?: number;
      sellerFeeBps?: number;
      nowMs?: number;
    },
    operationKey: string,
  ): Promise<OrderRecord> {
    const nowMs = params.nowMs ?? Date.now();
    const quote = calculateOrderQuote({
      ad: params.ad,
      takerUserId: params.takerUserId,
      quantity: params.quantity,
      ...(params.buyerFeeBps !== undefined ? { buyerFeeBps: params.buyerFeeBps } : {}),
      ...(params.sellerFeeBps !== undefined ? { sellerFeeBps: params.sellerFeeBps } : {}),
      now: new Date(nowMs),
    });

    const buyerId = params.ad.side === 'SELL' ? params.takerUserId : params.ad.ownerUserId;
    const sellerId = params.ad.side === 'SELL' ? params.ad.ownerUserId : params.takerUserId;

    this.orderSeq += 1;
    const orderId = `ord_${this.orderSeq}`;

    // Lock seller funds atomically before finalizing order creation.
    await this.ledger.lockFundsForEscrow({
      sellerId,
      asset: params.ad.asset,
      orderId,
      quantityMicros: toMicros(quote.quantity),
      idempotencyKey: `escrow_lock:${operationKey}`,
    });

    params.ad.remainingQuantity =
      Math.round((params.ad.remainingQuantity - quote.quantity) * 1e8) / 1e8;
    if (shouldAutoOfflineAd(params.ad)) {
      params.ad.status = 'OFFLINE';
    }

    const order: OrderRecord = {
      id: orderId,
      adId: params.ad.id,
      buyerId,
      sellerId,
      asset: params.ad.asset,
      quantity: quote.quantity,
      priceInr: quote.priceInr,
      grossFiatInr: quote.grossFiatInr,
      buyerFee: quote.buyerFee,
      sellerFee: quote.sellerFee,
      feeSnapshot: quote.feeSnapshot,
      paymentDeadlineMs: nowMs + params.ad.paymentWindowMin * 60_000,
      paymentClaimedAtMs: null,
      status: 'AWAITING_PAYMENT',
    };
    this.orders.set(orderId, order);

    this.events.push({
      orderId,
      actorUserId: params.takerUserId,
      eventType: 'ORDER_CREATED',
      fromStatus: 'CREATED',
      toStatus: 'AWAITING_PAYMENT',
      createdAtMs: nowMs,
    });
    this.notifications.push({
      userId: sellerId,
      type: 'ORDER_CREATED',
      orderId,
      message: `Escrow locked for order ${orderId}`,
    });

    return order;
  }

  markPaymentMade(params: { orderId: string; actorUserId: string; nowMs?: number }): OrderRecord {
    const nowMs = params.nowMs ?? Date.now();
    const order = this.orders.get(params.orderId);
    if (!order) {
      throw new Error(`Order not found: ${params.orderId}`);
    }
    if (order.buyerId !== params.actorUserId) {
      throw new Error('Only the buyer can mark payment made');
    }
    if (order.status !== 'AWAITING_PAYMENT' || order.paymentClaimedAtMs !== null) {
      throw new Error('Payment claim cannot be duplicated');
    }
    if (nowMs > order.paymentDeadlineMs) {
      throw new Error('Payment window has expired');
    }

    order.status = 'SELLER_CONFIRMATION_PENDING';
    order.paymentClaimedAtMs = nowMs;

    this.events.push({
      orderId: order.id,
      actorUserId: params.actorUserId,
      eventType: 'PAYMENT_CLAIMED',
      fromStatus: 'AWAITING_PAYMENT',
      toStatus: 'SELLER_CONFIRMATION_PENDING',
      createdAtMs: nowMs,
    });
    this.notifications.push({
      userId: order.sellerId,
      type: 'PAYMENT_CLAIMED',
      orderId: order.id,
      message: `Buyer marked INR payment made for order ${order.id}`,
    });

    return order;
  }

  async confirmPaymentReceived(params: {
    orderId: string;
    actorUserId: string;
    idempotencyKey: string;
    nowMs?: number;
  }): Promise<OrderRecord> {
    const nowMs = params.nowMs ?? Date.now();
    const idempotencyKey = params.idempotencyKey.trim();
    if (!idempotencyKey) {
      throw new Error('Idempotency key is required');
    }

    const order = this.orders.get(params.orderId);
    if (!order) {
      throw new Error(`Order not found: ${params.orderId}`);
    }
    if (order.sellerId !== params.actorUserId) {
      throw new Error('Only the seller can confirm payment receipt');
    }
    if (order.status === 'COMPLETED') {
      if (this.completedSettlementKeys.get(order.id) === idempotencyKey) {
        return order;
      }
      throw new Error('Order has already been settled with a different idempotency key');
    }
    if (order.status !== 'SELLER_CONFIRMATION_PENDING' && order.status !== 'PAYMENT_CLAIMED') {
      throw new Error(`Order is not eligible for settlement (status=${order.status})`);
    }

    const existing = this.settlementOperations.get(order.id);
    if (existing) {
      if (existing.idempotencyKey !== idempotencyKey) {
        throw new Error('Order settlement is already in progress with a different idempotency key');
      }
      return existing.result;
    }

    const operation = this.settleOrderOnce(order, params.actorUserId, idempotencyKey, nowMs);
    this.settlementOperations.set(order.id, { idempotencyKey, result: operation });
    try {
      return await operation;
    } catch (error) {
      if (this.settlementOperations.get(order.id)?.result === operation) {
        this.settlementOperations.delete(order.id);
      }
      throw error;
    }
  }

  private async settleOrderOnce(
    order: OrderRecord,
    actorUserId: string,
    idempotencyKey: string,
    nowMs: number,
  ): Promise<OrderRecord> {
    const { lockedCode: sellerLockedCode } = this.ledger.provisionUserAccounts(
      order.sellerId,
      order.asset,
    );
    const { availableCode: buyerAvailCode } = this.ledger.provisionUserAccounts(
      order.buyerId,
      order.asset,
    );
    const feeAccountCode = this.ledger.provisionPlatformAccount(order.asset, 'FEE_REVENUE');

    const totalMicros = toMicros(order.quantity);
    const buyerFeeMicros = toMicros(order.buyerFee);
    const buyerNetMicros = totalMicros - buyerFeeMicros;

    const entries = [
      {
        accountCode: sellerLockedCode,
        direction: 'DEBIT' as const,
        amountMicros: totalMicros,
        asset: order.asset,
      },
      {
        accountCode: buyerAvailCode,
        direction: 'CREDIT' as const,
        amountMicros: buyerNetMicros,
        asset: order.asset,
      },
      ...(buyerFeeMicros > 0n
        ? [
            {
              accountCode: feeAccountCode,
              direction: 'CREDIT' as const,
              amountMicros: buyerFeeMicros,
              asset: order.asset,
            },
          ]
        : []),
    ];

    await this.ledger.postJournal({
      referenceType: 'ORDER_SETTLEMENT',
      referenceId: order.id,
      idempotencyKey: `settle:${order.id}:${idempotencyKey}`,
      description: `Settle order ${order.id}`,
      entries,
    });

    order.status = 'COMPLETED';
    this.completedSettlementKeys.set(order.id, idempotencyKey);
    this.events.push({
      orderId: order.id,
      actorUserId,
      eventType: 'ORDER_COMPLETED',
      fromStatus: 'SELLER_CONFIRMATION_PENDING',
      toStatus: 'COMPLETED',
      createdAtMs: nowMs,
    });
    this.notifications.push({
      userId: order.buyerId,
      type: 'ORDER_COMPLETED',
      orderId: order.id,
      message: `Crypto released for order ${order.id}`,
    });

    return order;
  }

  async expireOrder(params: {
    orderId: string;
    ad: MarketplaceAd;
    nowMs?: number;
  }): Promise<OrderRecord> {
    const nowMs = params.nowMs ?? Date.now();
    const order = this.orders.get(params.orderId);
    if (!order) {
      throw new Error(`Order not found: ${params.orderId}`);
    }
    if (order.status !== 'AWAITING_PAYMENT') {
      throw new Error(`Cannot expire order in status ${order.status}`);
    }
    if (nowMs <= order.paymentDeadlineMs) {
      throw new Error('Payment deadline has not passed');
    }

    await this.ledger.unlockEscrowFunds({
      orderId: order.id,
      idempotencyKey: `unlock:${order.id}`,
      reason: 'Order payment window expired',
    });

    params.ad.remainingQuantity =
      Math.round((params.ad.remainingQuantity + order.quantity) * 1e8) / 1e8;
    order.status = 'EXPIRED';

    this.events.push({
      orderId: order.id,
      actorUserId: 'SYSTEM',
      eventType: 'EXPIRED',
      fromStatus: 'AWAITING_PAYMENT',
      toStatus: 'EXPIRED',
      createdAtMs: nowMs,
    });

    return order;
  }
}
