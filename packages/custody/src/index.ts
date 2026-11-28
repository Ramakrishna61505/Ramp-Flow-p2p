import type { RuntimeConfig } from '@ramp-flow/config';
import { MockCustodyProvider } from './mockProvider';
import type { CustodyProvider, RawWebhookInput, ValidatedWebhook } from './types';

export { assertSupportedAssetNetwork, MockCustodyProvider } from './mockProvider';
export type {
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

/**
 * Resolves the server-side custody provider.
 * Strictly prevents MockCustodyProvider from ever being instantiated in production.
 */
export function createCustodyProvider(
  config: Pick<RuntimeConfig, 'env' | 'custodyProviderMode'>,
): CustodyProvider {
  if (config.env === 'production' && config.custodyProviderMode === 'mock') {
    throw new Error('Mock custody provider cannot be used in production');
  }

  if (config.custodyProviderMode === 'mock') {
    return new MockCustodyProvider();
  }

  throw new Error(
    `Custody provider mode "${config.custodyProviderMode}" requires vendor adapter configuration (pending Phase 0 vendor sign-off).`,
  );
}

/**
 * In-memory idempotent webhook processor modeling persist-before-process behavior.
 */
export class WebhookEventProcessor {
  private readonly processedEventKeys = new Set<string>();

  async process(
    provider: CustodyProvider,
    input: RawWebhookInput,
    onEvent: (event: ValidatedWebhook) => Promise<void>,
  ): Promise<{ deduplicated: boolean; event: ValidatedWebhook }> {
    const event = await provider.validateWebhook(input);
    const key = `${event.providerName}:${event.providerEventId}`;
    if (this.processedEventKeys.has(key)) {
      return { deduplicated: true, event };
    }
    this.processedEventKeys.add(key);
    await onEvent(event);
    return { deduplicated: false, event };
  }
}
