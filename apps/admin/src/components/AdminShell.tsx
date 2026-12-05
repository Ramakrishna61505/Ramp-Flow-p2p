import { useEffect, useRef, useState, type ReactNode } from 'react';
import { CrowIcon } from './CrowLogo';
import { AdminNavigationLoader } from './AdminNavigationLoader';
import { AdminThemeToggle } from '../lib/AdminThemeProvider';
import type { AdminNavId } from '@ramp-flow/ui';
import type { AdminRole } from '@ramp-flow/types';
import { getAdminNavItems } from '../admin-access';

interface AdminShellProps {
  activeNav: AdminNavId;
  onSelectNav: (id: AdminNavId) => void;
  role: AdminRole;
  email: string;
  onSignOut: () => void;
  activeUsersCount?: number;
  pendingDisputesCount?: number | null;
  children: ReactNode;
}

export function AdminShell({
  activeNav,
  onSelectNav,
  role,
  email,
  onSignOut,
  activeUsersCount = 2,
  pendingDisputesCount = 0,
  children,
}: AdminShellProps) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isNavigating, setIsNavigating] = useState(false);
  const previousActiveNav = useRef(activeNav);
  const navItems = getAdminNavItems(role);

  useEffect(() => {
    if (previousActiveNav.current === activeNav) return;
    previousActiveNav.current = activeNav;

    setIsNavigating(true);
    const timer = window.setTimeout(() => setIsNavigating(false), 500);
    return () => window.clearTimeout(timer);
  }, [activeNav]);

  useEffect(() => {
    const narrowScreen = window.matchMedia('(max-width: 900px)');
    const resetForMobile = () => {
      if (narrowScreen.matches) setIsCollapsed(false);
    };
    resetForMobile();
    narrowScreen.addEventListener('change', resetForMobile);
    return () => narrowScreen.removeEventListener('change', resetForMobile);
  }, []);

  return (
    <div className="admin-root">
      {isNavigating && <AdminNavigationLoader />}
      <header className="admin-header">
        <div className="admin-brand">
          <CrowIcon className="admin-brand__icon" />
          <div>
            <div className="admin-brand__heading">
              <span className="admin-brand__name">
                RAMP-<span>FLOW</span>
              </span>
            </div>
            <p className="admin-brand__caption">Admin operations</p>
          </div>
        </div>
        <div className="admin-header__session">
          <span className="admin-header__account" title={email}>
            {role === 'SUPER_ADMIN' ? 'Super Admin' : 'Support Admin'}
          </span>
          <AdminThemeToggle />
          <button type="button" className="admin-header__signout" onClick={onSignOut}>
            Sign out
          </button>
        </div>
      </header>

      <div className={`admin-layout${isCollapsed ? ' admin-layout--collapsed' : ''}`}>
        <nav
          aria-label="Admin navigation"
          className={`admin-nav${isCollapsed ? ' admin-nav--collapsed' : ''}`}
        >
          <div className="admin-nav__header">
            <div className="admin-nav__label">Modules</div>
            <button
              type="button"
              className="admin-nav__collapse"
              aria-label={isCollapsed ? 'Expand navigation' : 'Collapse navigation'}
              aria-expanded={!isCollapsed}
              onClick={() => setIsCollapsed((current) => !current)}
            >
              {isCollapsed ? '→' : '←'}
            </button>
          </div>

          {navItems.map((item) => {
            const isActive = item.id === activeNav;
            let badgeText: string | null = null;
            if (item.id === 'users') badgeText = String(activeUsersCount);
            if (
              item.id === 'disputes' &&
              pendingDisputesCount !== null &&
              pendingDisputesCount > 0
            ) {
              badgeText = String(pendingDisputesCount);
            }

            return (
              <button
                key={item.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                className="admin-nav__item"
                aria-label={item.label}
                title={isCollapsed ? item.label : undefined}
                onClick={() => {
                  onSelectNav(item.id);
                }}
              >
                <span className="admin-nav__item-full">{item.label}</span>
                <span className="admin-nav__item-short" aria-hidden="true">
                  {NAV_SHORT_LABELS[item.id]}
                </span>
                {badgeText && <span className="admin-nav__badge">{badgeText}</span>}
              </button>
            );
          })}
        </nav>

        <main className="admin-content">{children}</main>
      </div>
    </div>
  );
}

const NAV_SHORT_LABELS: Record<AdminNavId, string> = {
  dashboard: 'DB',
  users: 'US',
  'admin-accounts': 'SA',
  disputes: 'DP',
  support: 'LS',
  announcements: 'AN',
  withdrawals: 'WD',
  fees: 'FW',
  reconciliation: 'RC',
  audit: 'AL',
  settings: 'ST',
};
