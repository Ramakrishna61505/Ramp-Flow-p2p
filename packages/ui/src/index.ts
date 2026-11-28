/**
 * Crow-Link design tokens: light neutral surfaces with restrained emerald/teal accent.
 * Designed around the Crow-Link handshake brand mark.
 */
export const colors = {
  background: '#FFFFFF',
  surface: '#F8FAFC',
  surfaceElevated: '#F1F5F9',
  border: '#E2E8F0',
  borderStrong: '#CBD5E1',
  textPrimary: '#0F172A',
  textSecondary: '#475569',
  textMuted: '#64748B',
  accent: '#0D9488',
  accentHover: '#0F766E',
  accentSoft: '#CCFBF1',
  success: '#059669',
  successSoft: '#D1FAE5',
  warning: '#D97706',
  warningSoft: '#FEF3C7',
  danger: '#DC2626',
  dangerSoft: '#FEE2E2',
} as const;

export const typography = {
  fontFamily:
    '"IBM Plex Sans", system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
  monoFamily: '"IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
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
  sm: 10,
  md: 14,
  lg: 20,
  xl: 24,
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
  | 'disputes'
  | 'support'
  | 'withdrawals'
  | 'fees'
  | 'reconciliation'
  | 'audit'
  | 'settings';

export const ADMIN_NAV_ITEMS: readonly { id: AdminNavId; label: string }[] = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'users', label: 'Users' },
  { id: 'disputes', label: 'Disputes' },
  { id: 'support', label: 'Live Support Desk' },
  { id: 'withdrawals', label: 'Withdrawals' },
  { id: 'fees', label: 'Fees & Wallet' },
  { id: 'reconciliation', label: 'Reconciliation' },
  { id: 'audit', label: 'Audit Logs' },
  { id: 'settings', label: 'Settings' },
] as const;
