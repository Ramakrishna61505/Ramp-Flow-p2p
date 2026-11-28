import { describe, expect, it, vi } from 'vitest';
import {
  MockCustodyProvider,
  WebhookEventProcessor,
  assertSupportedAssetNetwork,
  createCustodyProvider,
} from './index';

describe('Catalog & Custody Provider Isolation', () => {
  it('allows USDT on TRON, BSC, POLYGON and USDC on POLYGON only', async () => {
    const provider = new MockCustodyProvider();
    const tronUsdt = await provider.getDepositAddress({
      providerWalletRef: 'MOCK_WALLET_1',
      asset: 'USDT',
      network: 'TRON',
    });
    const bscUsdt = await provider.getDepositAddress({
      providerWalletRef: 'MOCK_WALLET_1',
      asset: 'USDT',
      network: 'BSC',
    });
    const polyUsdc = await provider.getDepositAddress({
      providerWalletRef: 'MOCK_WALLET_1',
      asset: 'USDC',
      network: 'POLYGON',
    });

    expect(tronUsdt.address.startsWith('TMock')).toBe(true);
    expect(bscUsdt.address.startsWith('0xMOCK')).toBe(true);
    expect(polyUsdc.isMock).toBe(true);
  });

  it('blocks unsupported asset/network combinations', () => {
    expect(() => assertSupportedAssetNetwork('USDC', 'TRON')).toThrow(
      'Unsupported asset/network combination: USDC on TRON',
    );
    expect(() => assertSupportedAssetNetwork('USDC', 'BSC')).toThrow(
      'Unsupported asset/network combination: USDC on BSC',
    );
  });

  it('never allows mock custody provider in production', () => {
    expect(() =>
      createCustodyProvider({ env: 'production', custodyProviderMode: 'mock' }),
    ).toThrow('Mock custody provider cannot be used in production');
  });

  it('processes simulated deposit webhooks idempotently across PENDING/CONFIRMED/FAILED states', async () => {
    const provider = new MockCustodyProvider();
    const processor = new WebhookEventProcessor();
    const handler = vi.fn().mockResolvedValue(undefined);

    const pendingPayload = provider.createSimulatedDepositWebhook({
      eventId: 'evt-pending-1',
      providerReference: 'dep-ref-1',
      asset: 'USDT',
      network: 'POLYGON',
      amount: '100.000000',
      status: 'PENDING',
    });

    const first = await processor.process(provider, pendingPayload, handler);
    const duplicate = await processor.process(provider, pendingPayload, handler);

    expect(first.deduplicated).toBe(false);
    expect(first.event.status).toBe('PENDING');
    expect(duplicate.deduplicated).toBe(true);
    expect(handler).toHaveBeenCalledTimes(1);

    const confirmedPayload = provider.createSimulatedDepositWebhook({
      eventId: 'evt-confirmed-1',
      providerReference: 'dep-ref-1',
      asset: 'USDT',
      network: 'POLYGON',
      amount: '100.000000',
      status: 'CONFIRMED',
    });
    const confirmed = await processor.process(provider, confirmedPayload, handler);
    expect(confirmed.event.status).toBe('CONFIRMED');
    expect(confirmed.event.confirmations).toBe(30);

    const failedPayload = provider.createSimulatedDepositWebhook({
      eventId: 'evt-failed-2',
      providerReference: 'dep-ref-2',
      asset: 'USDC',
      network: 'POLYGON',
      amount: '50.000000',
      status: 'FAILED',
    });
    const failed = await processor.process(provider, failedPayload, handler);
    expect(failed.event.status).toBe('FAILED');
  });
});
