import type { AppEnvironment, AssetNetworkConfig, AssetSymbol, NetworkCode } from '@ramp-flow/types';

export interface RuntimeConfig {
  env: AppEnvironment;
  supabaseUrl: string;
  supabaseAnonKey: string;
  custodyProviderMode: 'mock' | 'sandbox' | 'live';
  enableRealMoney: boolean;
  sentryDsn: string | undefined;
}

const REDACTED_KEYS = new Set([
  'password',
  'pin',
  'otp',
  'secret',
  'token',
  'privatekey',
  'apikey',
  'authorization',
  'upi_id',
  'account_number',
]);

/**
 * Resolves and validates environment configuration.
 * Prevents mock custody mode from ever running in production.
 */
export function loadRuntimeConfig(rawEnv: Record<string, string | undefined>): RuntimeConfig {
  const envValue = rawEnv['APP_ENV'] ?? 'development';
  if (envValue !== 'development' && envValue !== 'staging' && envValue !== 'production') {
    throw new Error(`Invalid APP_ENV: ${envValue}`);
  }

  const custodyModeRaw = rawEnv['CUSTODY_PROVIDER_MODE'] ?? (envValue === 'development' ? 'mock' : 'sandbox');
  if (custodyModeRaw !== 'mock' && custodyModeRaw !== 'sandbox' && custodyModeRaw !== 'live') {
    throw new Error(`Invalid CUSTODY_PROVIDER_MODE: ${custodyModeRaw}`);
  }

  if (envValue === 'production' && custodyModeRaw === 'mock') {
    throw new Error('Mock custody provider cannot be enabled in production');
  }

  return {
    env: envValue,
    supabaseUrl: rawEnv['SUPABASE_URL'] ?? '',
    supabaseAnonKey: rawEnv['SUPABASE_ANON_KEY'] ?? '',
    custodyProviderMode: custodyModeRaw,
    enableRealMoney: rawEnv['ENABLE_REAL_MONEY'] === 'true' && envValue === 'production',
    sentryDsn: rawEnv['SENTRY_DSN'] || undefined,
  };
}

/**
 * Initial config-driven asset/network matrix per ADR-0003.
 * Disabled by default until contract addresses are verified with custody provider.
 */
export const INITIAL_ASSET_NETWORKS: readonly AssetNetworkConfig[] = [
  {
    asset: 'USDT',
    network: 'TRON',
    chainFamily: 'TRON',
    tokenStandard: 'TRC20',
    decimals: 6,
    isDepositEnabled: false,
    isWithdrawalEnabled: false,
  },
  {
    asset: 'USDT',
    network: 'BSC',
    chainFamily: 'EVM',
    tokenStandard: 'BEP20',
    decimals: 18,
    isDepositEnabled: false,
    isWithdrawalEnabled: false,
  },
  {
    asset: 'USDT',
    network: 'POLYGON',
    chainFamily: 'EVM',
    tokenStandard: 'ERC20',
    decimals: 6,
    isDepositEnabled: false,
    isWithdrawalEnabled: false,
  },
  {
    asset: 'USDC',
    network: 'POLYGON',
    chainFamily: 'EVM',
    tokenStandard: 'ERC20',
    decimals: 6,
    isDepositEnabled: false,
    isWithdrawalEnabled: false,
  },
] as const;

export function isSupportedAssetNetwork(asset: AssetSymbol, network: NetworkCode): boolean {
  return INITIAL_ASSET_NETWORKS.some((item) => item.asset === asset && item.network === network);
}

export interface LogRecord {
  level: 'info' | 'warn' | 'error';
  message: string;
  correlationId: string;
  timestamp: string;
  context?: Record<string, unknown>;
}

/**
 * Redacts sensitive keys recursively before structured logging or error reporting.
 */
export function redactSensitiveData(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => redactSensitiveData(item));
  }
  if (value !== null && typeof value === 'object') {
    const output: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      if (REDACTED_KEYS.has(key.toLowerCase())) {
        output[key] = '[REDACTED]';
      } else {
        output[key] = redactSensitiveData(entry);
      }
    }
    return output;
  }
  return value;
}

export interface ErrorReporter {
  captureException(error: Error, context: { correlationId: string; extra?: Record<string, unknown> }): void;
}

/**
 * Sentry-compatible structured logger and error reporter.
 */
export function createLogger(service: string, reporter?: ErrorReporter) {
  return {
    info(message: string, correlationId: string, context?: Record<string, unknown>): LogRecord {
      const record: LogRecord = {
        level: 'info',
        message: `[${service}] ${message}`,
        correlationId,
        timestamp: new Date().toISOString(),
        ...(context ? { context: redactSensitiveData(context) as Record<string, unknown> } : {}),
      };
      console.info(JSON.stringify(record));
      return record;
    },
    error(
      message: string,
      correlationId: string,
      error: unknown,
      context?: Record<string, unknown>,
    ): LogRecord {
      const safeContext = context
        ? (redactSensitiveData(context) as Record<string, unknown>)
        : undefined;
      const errObj = error instanceof Error ? error : new Error(String(error));
      reporter?.captureException(errObj, {
        correlationId,
        ...(safeContext ? { extra: safeContext } : {}),
      });
      const record: LogRecord = {
        level: 'error',
        message: `[${service}] ${message}: ${errObj.message}`,
        correlationId,
        timestamp: new Date().toISOString(),
        ...(safeContext ? { context: safeContext } : {}),
      };
      console.error(JSON.stringify(record));
      return record;
    },
  };
}
