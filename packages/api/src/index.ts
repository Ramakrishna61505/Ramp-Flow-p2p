import type { RuntimeConfig } from '@ramp-flow/config';

export {
  assertAccountAccess,
  createAuthService,
  createSupabaseEphemeralClient,
  createSupabaseAnonClient,
  type AuthResult,
  type AuthServiceError,
} from './auth';


export interface ApiRequestMeta {
  correlationId: string;
  idempotencyKey?: string;
}

export interface ApiErrorShape {
  code: string;
  message: string;
  correlationId: string;
}

/**
 * Generates a unique correlation ID for tracing client requests through Edge Functions.
 */
export function createCorrelationId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `corr_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Creates a safe client context without exposing server secrets or financial authority.
 */
export function createApiClientContext(config: Pick<RuntimeConfig, 'env' | 'supabaseUrl'>) {
  return {
    env: config.env,
    baseUrl: config.supabaseUrl,
    createHeaders(meta: ApiRequestMeta): Record<string, string> {
      return {
        'Content-Type': 'application/json',
        'X-Correlation-Id': meta.correlationId,
        ...(meta.idempotencyKey ? { 'Idempotency-Key': meta.idempotencyKey } : {}),
      };
    },
  };
}
