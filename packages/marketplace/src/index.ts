import type { AdStatus, AssetSymbol, PaymentMethodType, TradeSide } from '@ramp-flow/types';

export const MAX_ACTIVE_ADS_PER_USER = 10;
export const MAX_PAYMENT_METHODS_PER_AD = 3;

export interface PaymentMethodSummary {
  id: string;
  ownerUserId: string;
  methodType: PaymentMethodType;
  label: string;
  isActive: boolean;
}

export interface CreateAdInput {
  ownerUserId: string;
  side: TradeSide;
  asset: AssetSymbol;
  priceInr: number;
  totalQuantity: number;
  minFiatInr: number;
  maxFiatInr: number;
  paymentWindowMin: number;
  paymentMethodIds: readonly string[];
  terms?: string;
}

export interface MarketplaceAd {
  id: string;
  ownerUserId: string;
  ownerWalletName: string;
  side: TradeSide;
  asset: AssetSymbol;
  priceInr: number;
  totalQuantity: number;
  remainingQuantity: number;
  minFiatInr: number;
  maxFiatInr: number;
  paymentWindowMin: number;
  paymentMethodTypes: readonly PaymentMethodType[];
  status: AdStatus;
  terms?: string;
}

export interface FeeConfigSnapshot {
  buyerFeeBps: number;
  sellerFeeBps: number;
  calculatedAt: string;
}

export interface OrderQuote {
  adId: string;
  quantity: number;
  priceInr: number;
  grossFiatInr: number;
  buyerFee: number;
  sellerFee: number;
  buyerReceivesNet: number;
  feeSnapshot: FeeConfigSnapshot;
}

/**
 * Validates ad creation rules: min/max INR, max 10 active ads, <=3 authorized payment methods,
 * and sufficient available balance for SELL ads.
 */
export function validateAdCreation(params: {
  input: CreateAdInput;
  existingActiveAdCount: number;
  userPaymentMethods: readonly PaymentMethodSummary[];
  sellerAvailableBalance: number;
}): { ok: true } | { ok: false; error: string } {
  const { input, existingActiveAdCount, userPaymentMethods, sellerAvailableBalance } = params;

  if (existingActiveAdCount >= MAX_ACTIVE_ADS_PER_USER) {
    return { ok: false, error: `Maximum ${MAX_ACTIVE_ADS_PER_USER} active ads allowed per user.` };
  }
  if (!Number.isFinite(input.priceInr) || input.priceInr <= 0) {
    return { ok: false, error: 'Price in INR must be greater than zero.' };
  }
  if (!Number.isFinite(input.totalQuantity) || input.totalQuantity <= 0) {
    return { ok: false, error: 'Total quantity must be greater than zero.' };
  }
  if (!Number.isFinite(input.minFiatInr) || input.minFiatInr <= 0) {
    return { ok: false, error: 'Minimum INR order limit must be greater than zero.' };
  }
  if (!Number.isFinite(input.maxFiatInr) || input.maxFiatInr < input.minFiatInr) {
    return { ok: false, error: 'Maximum INR limit must be greater than or equal to minimum.' };
  }
  if (input.paymentWindowMin < 5 || input.paymentWindowMin > 120) {
    return { ok: false, error: 'Payment window must be between 5 and 120 minutes.' };
  }
  if (
    input.paymentMethodIds.length < 1 ||
    input.paymentMethodIds.length > MAX_PAYMENT_METHODS_PER_AD
  ) {
    return { ok: false, error: `Select between 1 and ${MAX_PAYMENT_METHODS_PER_AD} payment methods.` };
  }

  const ownedActiveIds = new Set(
    userPaymentMethods
      .filter((pm) => pm.ownerUserId === input.ownerUserId && pm.isActive)
      .map((pm) => pm.id),
  );
  for (const pmId of input.paymentMethodIds) {
    if (!ownedActiveIds.has(pmId)) {
      return { ok: false, error: 'Unauthorized or inactive payment method selected.' };
    }
  }

  if (input.side === 'SELL' && input.totalQuantity > sellerAvailableBalance) {
    return {
      ok: false,
      error: `Not enough ${input.asset}. You have ${sellerAvailableBalance} available, but tried to list ${input.totalQuantity}.`,
    };
  }

  return { ok: true };
}

/**
 * Returns true if remaining inventory is below the ad's minimum INR order limit.
 */
export function shouldAutoOfflineAd(ad: Pick<MarketplaceAd, 'remainingQuantity' | 'priceInr' | 'minFiatInr'>): boolean {
  return ad.remainingQuantity * ad.priceInr < ad.minFiatInr;
}

/**
 * Server-side price & fee quote calculation with self-trade prevention and fee snapshot.
 */
export function calculateOrderQuote(params: {
  ad: MarketplaceAd;
  takerUserId: string;
  quantity: number;
  buyerFeeBps?: number;
  sellerFeeBps?: number;
  now?: Date;
}): OrderQuote {
  const {
    ad,
    takerUserId,
    quantity,
    buyerFeeBps = 50,
    sellerFeeBps = 50,
    now = new Date(),
  } = params;

  if (ad.status !== 'ONLINE') {
    throw new Error('Ad is not online.');
  }
  if (ad.ownerUserId === takerUserId) {
    throw new Error('Cannot trade against your own ad.');
  }
  if (!Number.isFinite(quantity) || quantity <= 0) {
    throw new Error('Order quantity must be positive.');
  }
  if (quantity > ad.remainingQuantity) {
    throw new Error('Requested quantity exceeds ad remaining inventory.');
  }

  const grossFiatInr = Math.round(quantity * ad.priceInr * 100) / 100;
  if (grossFiatInr < ad.minFiatInr || grossFiatInr > ad.maxFiatInr) {
    throw new Error(
      `Order amount ₹${grossFiatInr} is outside ad limits (₹${ad.minFiatInr} - ₹${ad.maxFiatInr}).`,
    );
  }

  const buyerFee = Math.round((quantity * buyerFeeBps) / 10000 * 1e8) / 1e8;
  const sellerFee = Math.round((quantity * sellerFeeBps) / 10000 * 1e8) / 1e8;
  const buyerReceivesNet = Math.round((quantity - buyerFee) * 1e8) / 1e8;

  return {
    adId: ad.id,
    quantity,
    priceInr: ad.priceInr,
    grossFiatInr,
    buyerFee,
    sellerFee,
    buyerReceivesNet,
    feeSnapshot: {
      buyerFeeBps,
      sellerFeeBps,
      calculatedAt: now.toISOString(),
    },
  };
}
