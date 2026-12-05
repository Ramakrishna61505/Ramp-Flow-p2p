import { afterEach, describe, expect, it, vi } from 'vitest';

describe('getBrowserAuthContext', () => {
  afterEach(() => {
    vi.resetModules();
    vi.unstubAllEnvs();
  });

  it('reuses one Supabase client across browser features', async () => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://rampflow-test.supabase.co');
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'test-anon-key');

    const { getBrowserAuthContext } = await import('./authClient');
    const first = getBrowserAuthContext();
    const second = getBrowserAuthContext();

    expect(first.ok).toBe(true);
    expect(second.ok).toBe(true);
    if (!first.ok || !second.ok) return;

    expect(second.data.client).toBe(first.data.client);
    expect(second.data.service).toBe(first.data.service);
  });
});
