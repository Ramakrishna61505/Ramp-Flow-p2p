import { describe, expect, it } from 'vitest';
import { canResolveDispute, getAdminNavItems, parseAdminRole } from './admin-access';

describe('admin access policy', () => {
  it('limits support navigation to operational modules', () => {
    expect(getAdminNavItems('SUPPORT_ADMIN').map((item) => item.id)).toEqual([
      'users',
      'disputes',
      'support',
      'announcements',
    ]);
  });

  it('exposes support account management only to super admins', () => {
    expect(getAdminNavItems('SUPER_ADMIN').map((item) => item.id)).toContain('admin-accounts');
    expect(getAdminNavItems('SUPPORT_ADMIN').map((item) => item.id)).not.toContain(
      'admin-accounts',
    );
  });

  it('allows only super admins to resolve escrow disputes', () => {
    expect(canResolveDispute('SUPER_ADMIN')).toBe(true);
    expect(canResolveDispute('SUPPORT_ADMIN')).toBe(false);
  });

  it('accepts only a valid role returned by the membership RPC', () => {
    expect(parseAdminRole([{ role: 'SUPPORT_ADMIN' }])).toBe('SUPPORT_ADMIN');
    expect(parseAdminRole([{ role: 'CUSTOMER' }])).toBeNull();
    expect(parseAdminRole(null)).toBeNull();
  });
});
