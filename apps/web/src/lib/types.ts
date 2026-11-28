export interface FiatCurrency {
  code: string;
  name: string;
  symbol: string;
  flag: string;
  min: number;
  max: number;
  usdRate: number; // 1 USD = X Fiat
}

export interface CryptoNetwork {
  id: string;
  name: string;
  shortName: string;
  feeUSD: number;
  icon?: string;
}

export interface CryptoToken {
  code: string;
  name: string;
  logo: string;
  priceUSD: number;
  networks: CryptoNetwork[];
  selectedNetwork: string;
}

export interface QuoteCalculation {
  fiatAmount: number;
  cryptoAmount: number;
  unitRate: number; // 1 Crypto = X Fiat
  onrampFee: number;
  networkFee: number;
  gatewayFee: number;
  totalPayable: number;
}
