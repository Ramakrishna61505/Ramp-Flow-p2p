import type { AssetSymbol, NetworkCode } from '@ramp-flow/types';

export type CustodyTxStatus = 'PENDING' | 'CONFIRMED' | 'FAILED';

export interface CreateWalletInput {
  userId: string;
  correlationId: string;
}

export interface ProviderWallet {
  providerName: string;
  providerWalletRef: string;
  isMock: boolean;
}

export interface DepositAddressInput {
  providerWalletRef: string;
  asset: AssetSymbol;
  network: NetworkCode;
}

export interface ProviderAddress {
  address: string;
  asset: AssetSymbol;
  network: NetworkCode;
  isMock: boolean;
}

export interface BalanceInput {
  providerWalletRef: string;
  asset: AssetSymbol;
  network: NetworkCode;
}

export interface ProviderBalance {
  available: string;
  pending: string;
  isMock: boolean;
}

export interface ProviderTransactionInput {
  providerReference: string;
}

export interface ProviderTransaction {
  providerReference: string;
  txHash: string;
  asset: AssetSymbol;
  network: NetworkCode;
  amount: string;
  status: CustodyTxStatus;
  confirmations: number;
  isMock: boolean;
}

export interface SubmitWithdrawalInput {
  providerWalletRef: string;
  asset: AssetSymbol;
  network: NetworkCode;
  destinationAddress: string;
  amount: string;
  idempotencyKey: string;
}

export interface ProviderWithdrawal {
  providerReference: string;
  txHash: string | null;
  status: CustodyTxStatus;
  isMock: boolean;
}

export interface RawWebhookInput {
  signature: string;
  rawBody: string;
}

export interface ValidatedWebhook {
  providerName: string;
  providerEventId: string;
  eventType: 'DEPOSIT_UPDATED' | 'WITHDRAWAL_UPDATED';
  providerReference: string;
  txHash: string;
  asset: AssetSymbol;
  network: NetworkCode;
  amount: string;
  status: CustodyTxStatus;
  confirmations: number;
  isMock: boolean;
}

/**
 * Server-only custody provider abstraction per ADR-0002.
 */
export interface CustodyProvider {
  readonly providerName: string;
  readonly isMock: boolean;
  createWallet(input: CreateWalletInput): Promise<ProviderWallet>;
  getDepositAddress(input: DepositAddressInput): Promise<ProviderAddress>;
  getBalance(input: BalanceInput): Promise<ProviderBalance>;
  getTransaction(input: ProviderTransactionInput): Promise<ProviderTransaction>;
  submitWithdrawal(input: SubmitWithdrawalInput): Promise<ProviderWithdrawal>;
  validateWebhook(input: RawWebhookInput): Promise<ValidatedWebhook>;
}
