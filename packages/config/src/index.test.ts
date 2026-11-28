import { describe, expect, it } from 'vitest';
import {
  INITIAL_ASSET_NETWORKS,
  isSupportedAssetNetwork,
  loadRuntimeConfig,
  redactSensitiveData,
} from './index';

describe('loadRuntimeConfig', () => {
  it('defaults to development mock mode when env is unset', () => {
    const config = loadRuntimeConfig({});
    expect(config.env).toBe('development');
    expect(config.custodyProviderMode).toBe('mock');
    expect(config.enableRealMoney).toBe(false);
  });

  it('rejects mock custody mode in production', () => {
    expect(() =>
      loadRuntimeConfig({
        APP_ENV: 'production',
        CUSTODY_PROVIDER_MODE: 'mock',
      }),
    ).toThrow('Mock custody provider cannot be enabled in production');
  });

  it('never enables real money outside production', () => {
    const config = loadRuntimeConfig({
      APP_ENV: 'staging',
      CUSTODY_PROVIDER_MODE: 'sandbox',
      ENABLE_REAL_MONEY: 'true',
    });
    expect(config.enableRealMoney).toBe(false);
  });
});

describe('INITIAL_ASSET_NETWORKS', () => {
  it('supports USDT on TRON, BSC, POLYGON and USDC on POLYGON only', () => {
    expect(isSupportedAssetNetwork('USDT', 'TRON')).toBe(true);
    expect(isSupportedAssetNetwork('USDT', 'BSC')).toBe(true);
    expect(isSupportedAssetNetwork('USDT', 'POLYGON')).toBe(true);
    expect(isSupportedAssetNetwork('USDC', 'POLYGON')).toBe(true);
    expect(isSupportedAssetNetwork('USDC', 'TRON')).toBe(false);
    expect(isSupportedAssetNetwork('USDC', 'BSC')).toBe(false);
    expect(INITIAL_ASSET_NETWORKS.every((entry) => !entry.isDepositEnabled)).toBe(true);
  });
});

describe('redactSensitiveData', () => {
  it('redacts secrets, PINs, OTPs, and payment tokens recursively', () => {
    const result = redactSensitiveData({
      walletName: 'crow_user',
      pin: '1234',
      nested: {
        otp: '654321',
        upi_id: 'user@upi',
        safe: 'ok',
      },
    });
    expect(result).toEqual({
      walletName: 'crow_user',
      pin: '[REDACTED]',
      nested: {
        otp: '[REDACTED]',
        upi_id: '[REDACTED]',
        safe: 'ok',
      },
    });
  });
});
