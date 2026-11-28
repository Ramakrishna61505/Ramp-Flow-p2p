import type { RuntimeConfig } from '@ramp-flow/config';

export function createTestRuntimeConfig(overrides?: Partial<RuntimeConfig>): RuntimeConfig {
  return {
    env: 'development',
    supabaseUrl: 'https://test-project.supabase.co',
    supabaseAnonKey: 'test-anon-key',
    custodyProviderMode: 'mock',
    enableRealMoney: false,
    sentryDsn: undefined,
    ...overrides,
  };
}
