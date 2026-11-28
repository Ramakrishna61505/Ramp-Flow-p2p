import { describe, expect, it } from 'vitest';
import { ADMIN_NAV_ITEMS, CUSTOMER_TABS, touchTargets, typography } from './index';

describe('Crow-Link UI Design Tokens', () => {
  it('enforces accessible minimum 44px touch targets', () => {
    expect(touchTargets.minHeight).toBeGreaterThanOrEqual(44);
    expect(touchTargets.minWidth).toBeGreaterThanOrEqual(44);
  });

  it('defines all 4 customer bottom navigation tabs in order', () => {
    expect(CUSTOMER_TABS.map((t) => t.id)).toEqual(['home', 'orders', 'wallet', 'profile']);
  });

  it('defines admin console navigation items and readable base typography', () => {
    expect(ADMIN_NAV_ITEMS.length).toBeGreaterThanOrEqual(8);
    expect(typography.sizes.md).toBe(16);
  });
});
