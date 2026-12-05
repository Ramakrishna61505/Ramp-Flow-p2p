import { describe, expect, it } from 'vitest';
import { buildAuthRedirectTarget, getSafeRedirectPath } from './authRedirect';

describe('auth redirect helpers', () => {
  it('falls back to the app for external and protocol-relative redirect targets', () => {
    expect(getSafeRedirectPath('https://example.test/steal-session')).toBe('/app');
    expect(getSafeRedirectPath('//example.test/steal-session')).toBe('/app');
  });

  it('preserves local trade intent when building the post-auth target', () => {
    expect(
      buildAuthRedirectTarget('/app?tab=market', {
        amount: '2500',
        asset: 'USDC',
        mode: 'sell',
      }),
    ).toBe('/app?tab=market&mode=sell&amount=2500&asset=USDC&checkout=true');
  });
});
