import { type ReactNode } from 'react';
import { CrowIcon } from './CrowLogo';
import {
  ADMIN_NAV_ITEMS,
  type AdminNavId,
  radii,
  spacing,
  touchTargets,
  typography,
} from '@ramp-flow/ui';

interface AdminShellProps {
  activeNav: AdminNavId;
  onSelectNav: (id: AdminNavId) => void;
  envLabel: string;
  openOrdersCount?: number;
  activeUsersCount?: number;
  children: ReactNode;
}

export function AdminShell({
  activeNav,
  onSelectNav,
  envLabel,
  openOrdersCount: _openOrdersCount = 1,
  activeUsersCount = 2,
  children,
}: AdminShellProps) {
  return (
    <div
      style={{
        minHeight: '100vh',
        backgroundColor: 'var(--admin-bg, #080c14)',
        color: 'var(--admin-text-main, #f8fafc)',
        fontFamily: typography.fontFamily,
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* Top Header */}
      <header
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 40,
          backgroundColor: 'rgba(15, 23, 42, 0.85)',
          backdropFilter: 'blur(12px)',
          WebkitBackdropFilter: 'blur(12px)',
          borderBottom: '1px solid var(--admin-border, rgba(255, 255, 255, 0.08))',
          padding: `${spacing.sm + 2}px ${spacing.lg}px`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: spacing.md,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: spacing.md }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
            {/* RAMP-FLOW Logo (Floating Static) */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', filter: 'drop-shadow(0 4px 12px rgba(16, 185, 129, 0.3))' }}>
              <CrowIcon style={{ width: 34, height: 34 }} />
            </div>

            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span
                  style={{
                    fontWeight: 800,
                    fontSize: typography.sizes.md,
                    letterSpacing: '-0.02em',
                    color: '#f8fafc',
                  }}
                >
                  RAMP-<span style={{ color: '#34d399' }}>FLOW</span>
                </span>
                <span
                  style={{
                    fontSize: 10,
                    fontWeight: 700,
                    padding: '1px 6px',
                    borderRadius: 4,
                    backgroundColor: 'rgba(16, 185, 129, 0.15)',
                    color: '#34d399',
                    border: '1px solid rgba(16, 185, 129, 0.3)',
                    letterSpacing: '0.05em',
                  }}
                >
                  ADMIN
                </span>
              </div>
              <div
                style={{
                  height: 2,
                  width: '100%',
                  backgroundColor: '#10b981',
                  borderRadius: 9999,
                  marginTop: 2,
                  opacity: 0.9,
                  boxShadow: '0 0 8px rgba(16, 185, 129, 0.4)',
                }}
              />
              <div
                style={{
                  fontSize: 11,
                  color: 'var(--admin-text-secondary, #94a3b8)',
                  letterSpacing: '-0.01em',
                  marginTop: 4,
                }}
              >
                Institutional P2P Custody & Treasury Engine
              </div>
            </div>
          </div>
        </div>

        {/* Status badges */}
        <div style={{ display: 'flex', alignItems: 'center', gap: spacing.sm }}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '4px 10px',
              borderRadius: radii.pill,
              backgroundColor: 'rgba(16, 185, 129, 0.1)',
              border: '1px solid rgba(16, 185, 129, 0.25)',
              fontSize: 11,
              fontWeight: 600,
              color: '#34d399',
            }}
          >
            <span className="cl-pulse-dot" />
            <span>Solvency: 100% · Online</span>
          </div>

          <span
            style={{
              backgroundColor: 'rgba(255, 255, 255, 0.06)',
              color: 'var(--admin-text-secondary, #94a3b8)',
              border: '1px solid var(--admin-border, rgba(255, 255, 255, 0.08))',
              padding: '4px 10px',
              borderRadius: radii.pill,
              fontSize: 11,
              fontWeight: 600,
              letterSpacing: '0.04em',
            }}
          >
            {envLabel} · CONSOLE
          </span>
        </div>
      </header>

      {/* Main Container */}
      <div
        style={{
          flex: 1,
          display: 'flex',
          flexWrap: 'wrap',
          maxWidth: 1360,
          width: '100%',
          margin: '0 auto',
          padding: spacing.lg,
          gap: spacing.lg,
          boxSizing: 'border-box',
        }}
      >
        {/* Navigation Sidebar */}
        <nav
          aria-label="Admin navigation"
          style={{
            flex: '1 1 240px',
            maxWidth: 270,
            display: 'flex',
            flexDirection: 'column',
            gap: 4,
            backgroundColor: 'var(--admin-surface, #0f172a)',
            border: '1px solid var(--admin-border, rgba(255, 255, 255, 0.08))',
            borderRadius: radii.lg,
            padding: spacing.sm + 4,
            boxShadow: '0 8px 24px -4px rgba(0, 0, 0, 0.4)',
            alignSelf: 'flex-start',
            position: 'sticky',
            top: 68,
          }}
        >
          <div
            style={{
              padding: '6px 12px 10px',
              fontSize: 11,
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: '0.08em',
              color: 'var(--admin-text-muted, #64748b)',
            }}
          >
            Console Modules
          </div>

          {ADMIN_NAV_ITEMS.map((item) => {
            const isActive = item.id === activeNav;
            let badgeText: string | null = null;
            if (item.id === 'dashboard') badgeText = 'Live';
            if (item.id === 'users') badgeText = String(activeUsersCount);
            if (item.id === 'disputes') badgeText = '0';
            if (item.id === 'support') badgeText = 'Live';

            return (
              <button
                key={item.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => {
                  onSelectNav(item.id);
                }}
                style={{
                  minHeight: touchTargets.minHeight,
                  textAlign: 'left',
                  padding: '9px 12px',
                  borderRadius: radii.md,
                  border: isActive ? '1px solid rgba(16, 185, 129, 0.3)' : '1px solid transparent',
                  backgroundColor: isActive ? 'rgba(16, 185, 129, 0.12)' : 'transparent',
                  color: isActive ? '#34d399' : 'var(--admin-text-secondary, #94a3b8)',
                  fontWeight: isActive ? 700 : 500,
                  fontSize: 13,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  transition: 'all 160ms ease',
                }}
                onMouseEnter={(e) => {
                  if (!isActive) {
                    e.currentTarget.style.backgroundColor =
                      'var(--admin-surface-elevated, #162238)';
                    e.currentTarget.style.color = '#f8fafc';
                  }
                }}
                onMouseLeave={(e) => {
                  if (!isActive) {
                    e.currentTarget.style.backgroundColor = 'transparent';
                    e.currentTarget.style.color = 'var(--admin-text-secondary, #94a3b8)';
                  }
                }}
              >
                <span>{item.label}</span>
                {badgeText && (
                  <span
                    style={{
                      fontSize: 10,
                      fontWeight: 700,
                      padding: '2px 7px',
                      borderRadius: radii.pill,
                      backgroundColor: isActive
                        ? 'rgba(16, 185, 129, 0.25)'
                        : 'rgba(255, 255, 255, 0.06)',
                      color: isActive ? '#34d399' : 'var(--admin-text-muted, #64748b)',
                    }}
                  >
                    {badgeText}
                  </span>
                )}
              </button>
            );
          })}

          {/* Quick System Summary in Sidebar */}
          <div
            style={{
              marginTop: spacing.md,
              paddingTop: spacing.md,
              borderTop: '1px solid var(--admin-border, rgba(255, 255, 255, 0.08))',
              fontSize: 11,
              color: 'var(--admin-text-muted, #64748b)',
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Settlement Rails</span>
              <span style={{ color: '#f8fafc', fontWeight: 600 }}>UPI / IMPS</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Supported Tokens</span>
              <span style={{ color: '#f8fafc', fontWeight: 600 }}>USDT · USDC</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Fiat Currency</span>
              <span style={{ color: '#34d399', fontWeight: 600 }}>INR (₹)</span>
            </div>
          </div>
        </nav>

        {/* Main Content Area */}
        <main style={{ flex: '999 1 600px', minWidth: 0 }}>{children}</main>
      </div>
    </div>
  );
}
