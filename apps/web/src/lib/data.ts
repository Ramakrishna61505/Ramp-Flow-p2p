import { FiatCurrency, CryptoToken } from './types';

export const FIAT_CURRENCIES: FiatCurrency[] = [
  {
    code: 'INR',
    name: 'Indian Rupee',
    symbol: '₹',
    flag: '🇮🇳',
    min: 500,
    max: 200000,
    usdRate: 86.8,
  },
];

export const CRYPTO_TOKENS: CryptoToken[] = [
  {
    code: 'USDT',
    name: 'Tether USD',
    logo: 'https://assets.coingecko.com/coins/images/325/small/Tether.png',
    priceUSD: 1.0,
    selectedNetwork: 'TRC20',
    networks: [
      { id: 'TRC20', name: 'TRON (TRC20)', shortName: 'TRC20', feeUSD: 1.2 },
      { id: 'BEP20', name: 'BNB Smart Chain (BEP20)', shortName: 'BEP20', feeUSD: 0.35 },
      { id: 'Polygon', name: 'Polygon PoS', shortName: 'Polygon', feeUSD: 0.15 },
    ],
  },
  {
    code: 'USDC',
    name: 'USD Coin',
    logo: 'https://assets.coingecko.com/coins/images/6319/small/usdc.png',
    priceUSD: 1.0,
    selectedNetwork: 'Polygon',
    networks: [{ id: 'Polygon', name: 'Polygon PoS', shortName: 'Polygon', feeUSD: 0.15 }],
  },
];
