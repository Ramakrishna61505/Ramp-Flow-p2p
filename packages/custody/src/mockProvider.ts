import { isSupportedAssetNetwork } from '@ramp-flow/config';
import type { AssetSymbol, NetworkCode } from '@ramp-flow/types';
import type {
  BalanceInput,
  CreateWalletInput,
  CustodyProvider,
  CustodyTxStatus,
  DepositAddressInput,
  ProviderAddress,
  ProviderBalance,
  ProviderTransaction,
  ProviderTransactionInput,
  ProviderWallet,
  ProviderWithdrawal,
  RawWebhookInput,
  SubmitWithdrawalInput,
  ValidatedWebhook,
} from './types';

export function assertSupportedAssetNetwork(asset: AssetSymbol, network: NetworkCode): void {
  if (!isSupportedAssetNetwork(asset, network)) {
    throw new Error(`Unsupported asset/network combination: ${asset} on ${network}`);
  }
}

function formatMockAddress(seed: string, network: NetworkCode): string {
  const hex = Array.from(seed)
    .map((ch) => ch.charCodeAt(0).toString(16).padStart(2, '0'))
    .join('')
    .slice(0, 32)
    .padEnd(32, '0');

  if (network === 'TRON') {
    return `TMock${hex.slice(0, 29)}`;
  }
  return `0xMOCK${hex.slice(0, 36)}`;
}

/**
 * Development-only mock custody provider.
 * All outputs carry explicit mock markers so they can never be mistaken for live funds.
 */
export class MockCustodyProvider implements CustodyProvider {
  readonly providerName = 'mock-custody';
  readonly isMock = true;

  private readonly transactions = new Map<string, ProviderTransaction>();

  async createWallet(input: CreateWalletInput): Promise<ProviderWallet> {
    return {
      providerName: this.providerName,
      providerWalletRef: `MOCK_WALLET_${input.userId}`,
      isMock: true,
    };
  }

  async getDepositAddress(input: DepositAddressInput): Promise<ProviderAddress> {
    assertSupportedAssetNetwork(input.asset, input.network);
    return {
      address: formatMockAddress(`${input.providerWalletRef}_${input.network}`, input.network),
      asset: input.asset,
      network: input.network,
      isMock: true,
    };
  }

  async getBalance(_input: BalanceInput): Promise<ProviderBalance> {
    assertSupportedAssetNetwork(_input.asset, _input.network);
    return {
      available: '0.000000',
      pending: '0.000000',
      isMock: true,
    };
  }

  async getTransaction(input: ProviderTransactionInput): Promise<ProviderTransaction> {
    const existing = this.transactions.get(input.providerReference);
    if (!existing) {
      throw new Error(`Mock transaction not found: ${input.providerReference}`);
    }
    return existing;
  }

  async submitWithdrawal(input: SubmitWithdrawalInput): Promise<ProviderWithdrawal> {
    assertSupportedAssetNetwork(input.asset, input.network);
    const providerReference = `MOCK_WD_${input.idempotencyKey}`;
    const txHash = `0xMOCK_TX_${input.idempotencyKey.slice(0, 16)}`;
    this.transactions.set(providerReference, {
      providerReference,
      txHash,
      asset: input.asset,
      network: input.network,
      amount: input.amount,
      status: 'PENDING',
      confirmations: 0,
      isMock: true,
    });
    return {
      providerReference,
      txHash,
      status: 'PENDING',
      isMock: true,
    };
  }

  /**
   * Simulates a deposit event payload for local development testing.
   */
  createSimulatedDepositWebhook(params: {
    eventId: string;
    providerReference: string;
    asset: AssetSymbol;
    network: NetworkCode;
    amount: string;
    status: CustodyTxStatus;
    confirmations?: number;
  }): RawWebhookInput {
    assertSupportedAssetNetwork(params.asset, params.network);
    const tx: ProviderTransaction = {
      providerReference: params.providerReference,
      txHash: `0xMOCK_DEP_${params.providerReference.slice(0, 16)}`,
      asset: params.asset,
      network: params.network,
      amount: params.amount,
      status: params.status,
      confirmations: params.confirmations ?? (params.status === 'CONFIRMED' ? 30 : 0),
      isMock: true,
    };
    this.transactions.set(params.providerReference, tx);

    return {
      signature: 'mock-signature',
      rawBody: JSON.stringify({
        providerEventId: params.eventId,
        eventType: 'DEPOSIT_UPDATED',
        ...tx,
      }),
    };
  }

  async validateWebhook(input: RawWebhookInput): Promise<ValidatedWebhook> {
    if (input.signature !== 'mock-signature') {
      throw new Error('Invalid mock webhook signature');
    }
    const parsed = JSON.parse(input.rawBody) as {
      providerEventId: string;
      eventType: 'DEPOSIT_UPDATED' | 'WITHDRAWAL_UPDATED';
      providerReference: string;
      txHash: string;
      asset: AssetSymbol;
      network: NetworkCode;
      amount: string;
      status: CustodyTxStatus;
      confirmations: number;
    };
    assertSupportedAssetNetwork(parsed.asset, parsed.network);
    return {
      providerName: this.providerName,
      ...parsed,
      isMock: true,
    };
  }
}
