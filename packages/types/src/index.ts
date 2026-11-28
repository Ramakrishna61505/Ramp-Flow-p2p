export type AppEnvironment = 'development' | 'staging' | 'production';

export type AssetSymbol = 'USDT' | 'USDC';
export type NetworkCode = 'TRON' | 'BSC' | 'POLYGON';
export type ChainFamily = 'TRON' | 'EVM';
export type FiatCode = 'INR';

export type AccountStatus = 'ACTIVE' | 'PENDING_REVIEW' | 'BLOCKED' | 'BANNED' | 'CLOSED';
export type AdminRole = 'SUPER_ADMIN' | 'SUPPORT_ADMIN';
export type KycStatus = 'NOT_STARTED' | 'PENDING' | 'VERIFIED' | 'REJECTED' | 'EXPIRED';
export type TradeSide = 'BUY' | 'SELL';
export type AdStatus = 'ONLINE' | 'OFFLINE' | 'CLOSED' | 'SUSPENDED';

export type OrderStatus =
  | 'CREATED'
  | 'FUNDS_LOCKED'
  | 'AWAITING_PAYMENT'
  | 'PAYMENT_CLAIMED'
  | 'SELLER_CONFIRMATION_PENDING'
  | 'DISPUTED'
  | 'SETTLEMENT_PENDING'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'EXPIRED'
  | 'REFUNDED'
  | 'FAILED';

export type PaymentMethodType = 'UPI' | 'IMPS';

export type OperationStatus =
  | 'REQUESTED'
  | 'SCREENING'
  | 'APPROVED'
  | 'SUBMITTED'
  | 'CONFIRMING'
  | 'CONFIRMED'
  | 'FAILED'
  | 'REJECTED'
  | 'CANCELLED'
  | 'REVERSED'
  | 'MANUAL_REVIEW';

export interface AssetNetworkConfig {
  asset: AssetSymbol;
  network: NetworkCode;
  chainFamily: ChainFamily;
  tokenStandard: 'TRC20' | 'BEP20' | 'ERC20';
  decimals: number;
  isDepositEnabled: boolean;
  isWithdrawalEnabled: boolean;
}

export interface UserProfile {
  id: string;
  walletName: string;
  displayName: string | null;
  walletNameInitialized: boolean;
  accountStatus: AccountStatus;
  statusReason: string | null;
  kycStatus: KycStatus;
}

export interface UserSessionRecord {
  id: string;
  userId: string;
  deviceLabel: string;
  platform: 'ios' | 'android' | 'web' | 'admin';
  isRevoked: boolean;
  revokedAt: string | null;
  revokedReason: string | null;
  lastSeenAt: string;
  createdAt: string;
}

