export interface P2PAdItem {
  id: string;
  advertiser: string;
  verified: boolean;
  tradesCount: number;
  completionRate: number;
  side: 'buy' | 'sell'; // "sell" ad = advertiser selling crypto (user buys from them); "buy" ad = advertiser buying crypto (user sells to them)
  asset: 'USDT' | 'USDC';
  networks: string[];
  priceInr: number;
  availableQuantity: number;
  minLimitInr: number;
  maxLimitInr: number;
  paymentMethods: ('UPI' | 'IMPS')[];
  paymentWindowMin: number;
  upiId?: string;
  bankDetails?: {
    accountNumber: string;
    ifsc: string;
    bankName: string;
    accountHolder: string;
  };
  terms?: string;
  isUserCreated?: boolean;
  accountAgeDays?: number;
  disputeCount?: number;
  isTrusted?: boolean;
}

export function isMerchantTrusted(ad: P2PAdItem): boolean {
  if (ad.isTrusted !== undefined) return ad.isTrusted;
  const trades = ad.tradesCount || 0;
  const rate = ad.completionRate || 0;
  const age = ad.accountAgeDays !== undefined ? ad.accountAgeDays : 90;
  const disputes = ad.disputeCount || 0;
  // Tiered Pro Merchant: Account age >= 60 days, >= 500 completed trades, >= 98% completion rate, 0 disputes
  return trades >= 500 && rate >= 98.0 && age >= 60 && disputes === 0;
}

export const DEFAULT_MARKET_ADS: P2PAdItem[] = [
  {
    id: 'ad-101',
    advertiser: 'mumbai_fx',
    verified: true,
    tradesCount: 1840,
    completionRate: 99.6,
    side: 'sell', // User can BUY from them
    asset: 'USDT',
    networks: ['TRC20', 'BEP20', 'Polygon'],
    priceInr: 89.45,
    availableQuantity: 4500,
    minLimitInr: 1000,
    maxLimitInr: 402525,
    paymentMethods: ['UPI', 'IMPS'],
    paymentWindowMin: 15,
    upiId: 'mumbai_fx@okhdfcbank',
    bankDetails: {
      accountNumber: '50100492817281',
      ifsc: 'HDFC0000128',
      bankName: 'HDFC Bank',
      accountHolder: 'Mumbai FX Desk',
    },
    terms: 'Instant release on payment confirmation. 24/7 online.',
    accountAgeDays: 180,
    disputeCount: 0,
  },
  {
    id: 'ad-102',
    advertiser: 'delhi_fx_desk',
    verified: true,
    tradesCount: 920,
    completionRate: 98.9,
    side: 'sell',
    asset: 'USDC',
    networks: ['Polygon'],
    priceInr: 89.2,
    availableQuantity: 2800,
    minLimitInr: 2000,
    maxLimitInr: 249760,
    paymentMethods: ['UPI', 'IMPS'],
    paymentWindowMin: 15,
    upiId: 'delhi.desk@icici',
    bankDetails: {
      accountNumber: '000105029182',
      ifsc: 'ICIC0000001',
      bankName: 'ICICI Bank',
      accountHolder: 'Delhi FX Desk Ltd',
    },
    terms: 'USDC on Polygon PoS only. Fast UPI settlement.',
    accountAgeDays: 120,
    disputeCount: 0,
  },
  {
    id: 'ad-103',
    advertiser: 'bangalore_trader',
    verified: true,
    tradesCount: 650,
    completionRate: 100.0,
    side: 'sell',
    asset: 'USDT',
    networks: ['Polygon', 'BEP20', 'TRC20'],
    priceInr: 89.5,
    availableQuantity: 1200,
    minLimitInr: 500,
    maxLimitInr: 107400,
    paymentMethods: ['UPI', 'IMPS'],
    paymentWindowMin: 15,
    upiId: 'bangalore_trader@ybl',
    bankDetails: {
      accountNumber: '920020018271829',
      ifsc: 'UTIB0000040',
      bankName: 'Axis Bank',
      accountHolder: 'Bangalore Trader Corp',
    },
    terms: 'Double-entry safe lock active.',
    accountAgeDays: 75,
    disputeCount: 0,
  },
  {
    id: 'ad-104',
    advertiser: 'pune_crypto_desk',
    verified: true,
    tradesCount: 1420,
    completionRate: 99.7,
    side: 'sell',
    asset: 'USDT',
    networks: ['TRC20', 'BEP20', 'Polygon'],
    priceInr: 89.3,
    availableQuantity: 6000,
    minLimitInr: 1000,
    maxLimitInr: 535800,
    paymentMethods: ['UPI', 'IMPS'],
    paymentWindowMin: 15,
    upiId: 'punecrypto@axl',
    bankDetails: {
      accountNumber: '91802004819201',
      ifsc: 'UTIB0000180',
      bankName: 'Axis Bank',
      accountHolder: 'Pune Crypto Desk',
    },
    terms: 'Fast 60-second UPI payment verification.',
    accountAgeDays: 150,
    disputeCount: 0,
  },
  {
    id: 'ad-201',
    advertiser: 'hyderabad_crypto',
    verified: true,
    tradesCount: 2150,
    completionRate: 99.8,
    side: 'buy', // User can SELL to them
    asset: 'USDT',
    networks: ['TRC20', 'Polygon', 'BEP20'],
    priceInr: 89.1,
    availableQuantity: 5000,
    minLimitInr: 2000,
    maxLimitInr: 445500,
    paymentMethods: ['UPI', 'IMPS'],
    paymentWindowMin: 15,
    upiId: 'hydcrypto@paytm',
    bankDetails: {
      accountNumber: '919876543210',
      ifsc: 'PYTM0123456',
      bankName: 'Paytm Payments Bank',
      accountHolder: 'Hyderabad Crypto Node',
    },
    terms: 'Instant bank IMPS and UPI payment within 60 seconds.',
    accountAgeDays: 210,
    disputeCount: 0,
  },
  {
    id: 'ad-202',
    advertiser: 'chennai_liquidity',
    verified: true,
    tradesCount: 1100,
    completionRate: 99.2,
    side: 'buy',
    asset: 'USDC',
    networks: ['Polygon'],
    priceInr: 88.9,
    availableQuantity: 3400,
    minLimitInr: 1000,
    maxLimitInr: 302260,
    paymentMethods: ['UPI', 'IMPS'],
    paymentWindowMin: 15,
    upiId: 'chennai.liq@sbi',
    bankDetails: {
      accountNumber: '201928192019',
      ifsc: 'SBIN0001234',
      bankName: 'State Bank of India',
      accountHolder: 'Chennai Liquidity Desk',
    },
    terms: 'Strictly Polygon network. Immediate UPI payout.',
    accountAgeDays: 95,
    disputeCount: 0,
  },
  {
    id: 'ad-203',
    advertiser: 'kolkata_capital',
    verified: true,
    tradesCount: 2890,
    completionRate: 99.9,
    side: 'buy',
    asset: 'USDT',
    networks: ['TRC20', 'Polygon', 'BEP20'],
    priceInr: 89.25,
    availableQuantity: 7500,
    minLimitInr: 1000,
    maxLimitInr: 669375,
    paymentMethods: ['UPI', 'IMPS'],
    paymentWindowMin: 15,
    upiId: 'kolkatacapital@icici',
    bankDetails: {
      accountNumber: '002805018291',
      ifsc: 'ICIC0000028',
      bankName: 'ICICI Bank',
      accountHolder: 'Kolkata Capital P2P',
    },
    terms: 'Top cash buyer. Instant payment via IMPS / UPI.',
    accountAgeDays: 320,
    disputeCount: 0,
  },
];

export function getAllMarketAds(): P2PAdItem[] {
  if (typeof window === 'undefined') return DEFAULT_MARKET_ADS;
  try {
    const stored = localStorage.getItem('crow_p2p_ads');
    if (stored) {
      const parsed = JSON.parse(stored);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return [...parsed, ...DEFAULT_MARKET_ADS];
      }
    }
  } catch {}
  return DEFAULT_MARKET_ADS;
}

export interface MatchQuery {
  side: 'buy' | 'sell'; // Taker action: "buy" means taker wants to buy crypto; "sell" means taker wants to sell crypto
  asset: 'USDT' | 'USDC';
  fiatAmount: number;
  network?: string;
  customAds?: P2PAdItem[];
}

export interface MatchResult {
  match: P2PAdItem | null;
  minAvailableLimit: number;
  maxAvailableLimit: number;
  candidateCount: number;
}

export function findBestMatchingAd(query: MatchQuery): MatchResult {
  const allAds = query.customAds || getAllMarketAds();
  // If taker is buying crypto, maker must be selling (side === "sell")
  // If taker is selling crypto, maker must be buying (side === "buy")
  const targetMakerSide = query.side === 'buy' ? 'sell' : 'buy';

  const sideAndAssetCandidates = allAds.filter(
    (ad) => ad.side === targetMakerSide && ad.asset === query.asset,
  );

  let minLimit = Number.MAX_SAFE_INTEGER;
  let maxLimit = 0;
  for (const ad of sideAndAssetCandidates) {
    if (ad.minLimitInr < minLimit) minLimit = ad.minLimitInr;
    if (ad.maxLimitInr > maxLimit) maxLimit = ad.maxLimitInr;
  }

  const matchingAds = sideAndAssetCandidates.filter((ad) => {
    // Check order limits
    if (query.fiatAmount < ad.minLimitInr || query.fiatAmount > ad.maxLimitInr) {
      return false;
    }
    // Check inventory
    const requiredCrypto = query.fiatAmount / ad.priceInr;
    if (requiredCrypto > ad.availableQuantity) {
      return false;
    }
    // Optional network check (if ad specifies supported chains)
    if (query.network && ad.networks.length > 0 && !ad.networks.includes(query.network)) {
      // If USDC, must be Polygon
      if (query.asset === 'USDC' && !ad.networks.includes('Polygon')) {
        return false;
      }
    }
    return true;
  });

  if (matchingAds.length === 0) {
    return {
      match: null,
      minAvailableLimit: minLimit === Number.MAX_SAFE_INTEGER ? 500 : minLimit,
      maxAvailableLimit: maxLimit === 0 ? 500000 : maxLimit,
      candidateCount: 0,
    };
  }

  // Best Price sorting:
  // For BUY taker: lowest price is best
  // For SELL taker: highest price is best
  const sorted = matchingAds.sort((a, b) => {
    if (query.side === 'buy') {
      if (a.priceInr !== b.priceInr) return a.priceInr - b.priceInr;
    } else {
      if (a.priceInr !== b.priceInr) return b.priceInr - a.priceInr;
    }
    // Secondary sort: highest completion rate
    return b.completionRate - a.completionRate;
  });

  return {
    match: sorted[0],
    minAvailableLimit: minLimit,
    maxAvailableLimit: maxLimit,
    candidateCount: sorted.length,
  };
}
