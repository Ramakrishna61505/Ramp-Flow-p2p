import type { AdminRole } from '@ramp-flow/types';
import { ADMIN_NAV_ITEMS, type AdminNavId } from '@ramp-flow/ui';

const SUPPORT_NAV_IDS: ReadonlySet<AdminNavId> = new Set([
  'users',
  'disputes',
  'support',
  'announcements',
]);

export function getAdminNavItems(role: AdminRole) {
  return ADMIN_NAV_ITEMS.filter(
    (item) => role === 'SUPER_ADMIN' || SUPPORT_NAV_IDS.has(item.id),
  );
}

export function canResolveDispute(role: AdminRole): boolean {
  return role === 'SUPER_ADMIN';
}

export function parseAdminRole(value: unknown): AdminRole | null {
  if (!Array.isArray(value)) return null;
  const membership = value[0];
  if (typeof membership !== 'object' || membership === null || !('role' in membership)) {
    return null;
  }
  const role = membership.role;
  return role === 'SUPER_ADMIN' || role === 'SUPPORT_ADMIN' ? role : null;
}
