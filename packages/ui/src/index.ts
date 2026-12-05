/**
 * Shared RAMP-FLOW design tokens.
 */
export const colors = {
  background: '#191A19',
  surface: '#1E1F1E',
  surfaceElevated: '#252625',
  border: '#333333',
  borderStrong: '#F3F3F3',
  textPrimary: '#FFFFFF',
  textSecondary: '#B0B0B0',
  textMuted: '#B0B0B0',
  accent: '#B9FF66',
  accentHover: '#A5E94F',
  accentSoft: '#29391B',
  success: '#B9FF66',
  successSoft: '#29391B',
  warning: '#D97706',
  warningSoft: '#FEF3C7',
  danger: '#DC2626',
  dangerSoft: '#FEE2E2',
} as const;

export const typography = {
  fontFamily:
    '"Space Grotesk", system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
  monoFamily: '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
  sizes: {
    xs: 12,
    sm: 14,
    md: 16,
    lg: 18,
    xl: 22,
    display: 32,
  },
  weights: {
    regular: '400',
    medium: '500',
    semibold: '600',
    bold: '700',
  },
} as const;

export const motion = {
  durationFast: '150ms',
  durationNormal: '220ms',
  durationSheet: '260ms',
  easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
} as const;

export const radii = {
  sm: 8,
  md: 12,
  lg: 24,
  xl: 32,
  pill: 9999,
} as const;

export const shadows = {
  card: '0 2px 10px rgba(15, 23, 42, 0.04)',
  elevated: '0 10px 30px rgba(15, 23, 42, 0.08)',
  sheet: '0 -8px 32px rgba(15, 23, 42, 0.12)',
} as const;

export const touchTargets = {
  minHeight: 44,
  minWidth: 44,
} as const;

export const breakpoints = {
  smallMobile: 360,
  mobile: 390,
  tablet: 768,
  desktop: 1024,
} as const;

export type CustomerTabId = 'home' | 'orders' | 'wallet' | 'profile';

export const CUSTOMER_TABS: readonly { id: CustomerTabId; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'orders', label: 'Orders' },
  { id: 'wallet', label: 'Wallet' },
  { id: 'profile', label: 'Profile' },
] as const;

export type AdminNavId =
  | 'dashboard'
  | 'users'
  | 'admin-accounts'
  | 'disputes'
  | 'support'
  | 'announcements'
  | 'withdrawals'
  | 'fees'
  | 'reconciliation'
  | 'audit'
  | 'settings';

export const ADMIN_NAV_ITEMS: readonly { id: AdminNavId; label: string }[] = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'users', label: 'Users' },
  { id: 'admin-accounts', label: 'Support Accounts' },
  { id: 'disputes', label: 'Disputes' },
  { id: 'support', label: 'Live Support Desk' },
  { id: 'announcements', label: 'Announcements' },
  { id: 'withdrawals', label: 'Withdrawals' },
  { id: 'fees', label: 'Fees & Wallet' },
  { id: 'reconciliation', label: 'Reconciliation' },
  { id: 'audit', label: 'Audit Logs' },
  { id: 'settings', label: 'Settings' },
] as const;
