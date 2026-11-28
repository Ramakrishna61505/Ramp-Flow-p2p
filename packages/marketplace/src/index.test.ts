import { describe, expect, it } from 'vitest';
import {
  type MarketplaceAd,
  type PaymentMethodSummary,
  calculateOrderQuote,
  shouldAutoOfflineAd,
  validateAdCreation,
} from './index';

const sellerPaymentMethods: PaymentMethodSummary[] = [
  { id: 'pm-1', ownerUserId: 'seller-1', methodType: 'UPI', label: 'Primary UPI', isActive: true },
  { id: 'pm-2', ownerUserId: 'seller-1', methodType: 'IMPS', label: 'HDFC IMPS', isActive: true },
  { id: 'pm-3', ownerUserId: 'other-user', methodType: 'UPI', label: 'Other', isActive: true },
];

const sampleAd: MarketplaceAd = {
  id: 'ad-1',
  ownerUserId: 'seller-1',
  ownerWalletName: 'crow_seller',
  side: 'SELL',
  asset: 'USDT',
  priceInr: 89.5,
  totalQuantity: 500,
  remainingQuantity: 500,
  minFiatInr: 1000,
  maxFiatInr: 25000,
  paymentWindowMin: 15,
  paymentMethodTypes: ['UPI', 'IMPS'],
  status: 'ONLINE',
};

describe('Marketplace ad validation', () => {
  it('enforces max 10 active ads per user', () => {
    const res = validateAdCreation({
      input: {
        ownerUserId: 'seller-1',
        side: 'SELL',
        asset: 'USDT',
        priceInr: 89.5,
        totalQuantity: 100,
        minFiatInr: 500,
        maxFiatInr: 5000,
        paymentWindowMin: 15,
        paymentMethodIds: ['pm-1'],
      },
      existingActiveAdCount: 10,
      userPaymentMethods: sellerPaymentMethods,
      sellerAvailableBalance: 500,
    });
    expect(res.ok).toBe(false);
  });

  it('rejects unauthorized payment methods and over-allocated SELL quantity', () => {
    const unauthorizedPm = validateAdCreation({
      input: {
        ownerUserId: 'seller-1',
        side: 'SELL',
        asset: 'USDT',
        priceInr: 89.5,
        totalQuantity: 100,
        minFiatInr: 500,
        maxFiatInr: 5000,
        paymentWindowMin: 15,
        paymentMethodIds: ['pm-3'],
      },
      existingActiveAdCount: 0,
      userPaymentMethods: sellerPaymentMethods,
      sellerAvailableBalance: 500,
    });
    expect(unauthorizedPm.ok).toBe(false);

    const overAllocated = validateAdCreation({
      input: {
        ownerUserId: 'seller-1',
        side: 'SELL',
        asset: 'USDT',
        priceInr: 89.5,
        totalQuantity: 600,
        minFiatInr: 500,
        maxFiatInr: 5000,
        paymentWindowMin: 15,
        paymentMethodIds: ['pm-1'],
      },
      existingActiveAdCount: 0,
      userPaymentMethods: sellerPaymentMethods,
      sellerAvailableBalance: 500,
    });
    expect(overAllocated.ok).toBe(false);
  });

  it('auto-offlines ads when remaining inventory falls below min INR limit', () => {
    expect(shouldAutoOfflineAd({ remainingQuantity: 10, priceInr: 89.5, minFiatInr: 1000 })).toBe(
      true,
    );
    expect(shouldAutoOfflineAd({ remainingQuantity: 20, priceInr: 89.5, minFiatInr: 1000 })).toBe(
      false,
    );
  });
});

describe('calculateOrderQuote', () => {
  it('prevents self-trading', () => {
    expect(() =>
      calculateOrderQuote({
        ad: sampleAd,
        takerUserId: 'seller-1',
        quantity: 100,
      }),
    ).toThrow('Cannot trade against your own ad');
  });

  it('calculates INR gross amount, fees, and immutable fee snapshot', () => {
    const quote = calculateOrderQuote({
      ad: sampleAd,
      takerUserId: 'buyer-1',
      quantity: 100,
      buyerFeeBps: 50,
      sellerFeeBps: 50,
      now: new Date('2026-11-25T10:00:00.000Z'),
    });

    expect(quote.grossFiatInr).toBe(8950);
    expect(quote.buyerFee).toBe(0.5);
    expect(quote.sellerFee).toBe(0.5);
    expect(quote.buyerReceivesNet).toBe(99.5);
    expect(quote.feeSnapshot).toEqual({
      buyerFeeBps: 50,
      sellerFeeBps: 50,
      calculatedAt: '2026-11-25T10:00:00.000Z',
    });
  });
});
