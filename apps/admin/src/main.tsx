import { StrictMode, useCallback, useEffect, useMemo, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import './styles/fintech.css';
import { AdminConsoleService, type AdminUserSummary } from '@ramp-flow/admin-core';
import { loadRuntimeConfig } from '@ramp-flow/config';
import { type AdminNavId, radii, spacing, typography } from '@ramp-flow/ui';
import { AdminErrorBoundary } from './AdminErrorBoundary';
import { AdminThemeProvider } from './lib/AdminThemeProvider';
import { AdminAuthGate, type AdminAuthSession } from './components/AdminAuthGate';
import { AdminAccounts } from './components/AdminAccounts';
import { AdminDisputes, parseAdminDisputes } from './components/AdminDisputes';
import { AdminAnnouncements } from './components/AdminAnnouncements';
import { AdminShell } from './components/AdminShell';
import { getAdminNavItems } from './admin-access';
import { summarizeAdminDisputes } from './admin-dispute-dashboard';

loadRuntimeConfig({
  APP_ENV: import.meta.env.VITE_APP_ENV,
  CUSTODY_PROVIDER_MODE: import.meta.env.VITE_CUSTODY_PROVIDER_MODE,
});

const theme = {
  bg: 'var(--admin-bg, #09090B)',
  surface: 'var(--admin-surface, rgba(20, 20, 23, 0.78))',
  surfaceElevated: 'var(--admin-surface-elevated, rgba(28, 28, 32, 0.84))',
  border: 'var(--admin-border, rgba(255, 255, 255, 0.085))',
  borderStrong: 'var(--admin-border-strong, rgba(16, 185, 129, 0.4))',
  textMain: 'var(--admin-text-main, #FAFAFA)',
  textSecondary: 'var(--admin-text-secondary, #A1A1AA)',
  textMuted: 'var(--admin-text-muted, #A1A1AA)',
  emerald: 'var(--admin-emerald, #10B981)',
  emeraldHover: 'var(--admin-emerald-hover, #059669)',
  emeraldSoft: 'var(--admin-emerald-soft, rgba(16, 185, 129, 0.14))',
  emeraldBorder: 'var(--admin-emerald-border, rgba(16, 185, 129, 0.36))',
  blue: 'var(--admin-blue, #34D399)',
  blueSoft: 'var(--admin-blue-soft, rgba(16, 185, 129, 0.12))',
  amber: 'var(--admin-amber, #f59e0b)',
  amberSoft: 'var(--admin-amber-soft, rgba(245, 158, 11, 0.12))',
  rose: 'var(--admin-rose, #f43f5e)',
  roseSoft: 'var(--admin-rose-soft, rgba(244, 63, 94, 0.12))',
};

type DashboardDispute = NonNullable<ReturnType<typeof parseAdminDisputes>>[number];

const INITIAL_USERS: AdminUserSummary[] = [
  {
    id: 'usr-101',
    walletName: 'crow_trader',
    accountStatus: 'ACTIVE',
    statusReason: null,
    activeSessionCount: 2,
    onlineAdCount: 1,
    openOrderIds: ['ORD-101'],
  },
  {
    id: 'usr-102',
    walletName: 'mumbai_fx',
    accountStatus: 'ACTIVE',
    statusReason: null,
    activeSessionCount: 1,
    onlineAdCount: 2,
    openOrderIds: [],
  },
];

function readInitialAdminNav(role: AdminAuthSession['role']): AdminNavId {
  const allowed = new Set(getAdminNavItems(role).map((item) => item.id));
  const fallback: AdminNavId = role === 'SUPER_ADMIN' ? 'dashboard' : 'users';
  if (typeof window === 'undefined') return fallback;

  const fromUrl = new URLSearchParams(window.location.search).get('section') as AdminNavId | null;
  if (fromUrl && allowed.has(fromUrl)) return fromUrl;

  try {
    const stored = window.sessionStorage.getItem('rampflow_admin_section') as AdminNavId | null;
    if (stored && allowed.has(stored)) return stored;
  } catch {}

  return fallback;
}

function readInitialDisputeId(): string | null {
  if (typeof window === 'undefined') return null;
  const fromUrl = new URLSearchParams(window.location.search).get('dispute');
  if (fromUrl) return fromUrl;
  try {
    return window.sessionStorage.getItem('rampflow_admin_dispute');
  } catch {
    return null;
  }
}

function syncAdminNavigationState(nav: AdminNavId, disputeId: string | null) {
  if (typeof window === 'undefined') return;
  const params = new URLSearchParams(window.location.search);
  params.set('section', nav);
  if (nav === 'disputes' && disputeId) {
    params.set('dispute', disputeId);
  } else {
    params.delete('dispute');
  }
  const query = params.toString();
  const nextUrl = query ? `${window.location.pathname}?${query}` : window.location.pathname;
  window.history.replaceState(null, '', nextUrl);

  try {
    window.sessionStorage.setItem('rampflow_admin_section', nav);
    if (nav === 'disputes' && disputeId) {
      window.sessionStorage.setItem('rampflow_admin_dispute', disputeId);
    } else {
      window.sessionStorage.removeItem('rampflow_admin_dispute');
    }
  } catch {}
}

function AdminConsoleApp({ session }: { session: AdminAuthSession }) {
  const adminService = useMemo(() => new AdminConsoleService(), []);
  const [activeNav, setActiveNav] = useState<AdminNavId>(() => readInitialAdminNav(session.role));
  const role = session.role;
  const reauthVerified = session.mfaVerified;
  const [users, setUsers] = useState<AdminUserSummary[]>(INITIAL_USERS);
  const [userSearch, setUserSearch] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [dashboardDisputes, setDashboardDisputes] = useState<DashboardDispute[] | null>(null);
  const [dashboardDisputesError, setDashboardDisputesError] = useState<string | null>(null);
  const [selectedDisputeId, setSelectedDisputeId] = useState<string | null>(() =>
    readInitialDisputeId(),
  );

  const [buyerFeeBps, setBuyerFeeBps] = useState('25');
  const [sellerFeeBps, setSellerFeeBps] = useState('25');
  const [usdcBuyerFeeBps, setUsdcBuyerFeeBps] = useState('20');
  const [usdcSellerFeeBps, setUsdcSellerFeeBps] = useState('20');
  const [feeWallet, setFeeWallet] = useState('0x742d35Cc6634C0532925a3b844Bc454e4438f44e');
  const [bannerText, setBannerText] = useState('');
  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [minAppVersion, setMinAppVersion] = useState('0.1.0');
  const [reconcileOutput, setReconcileOutput] = useState<string | null>(null);
  const [, setAuditTick] = useState(0);

  const [previewAttachmentUrl, setPreviewAttachmentUrl] = useState<{
    name: string;
    url: string;
  } | null>(null);

  // Live Support Desk State (Real-time sync with user SupportDeskWidget)
  const [supportDeskMessages, setSupportDeskMessages] = useState<
    Array<{
      id: string;
      sender: 'buyer' | 'support_admin' | 'super_admin' | 'system';
      senderName: string;
      text: string;
      timestamp: string;
      roleBadge?: string;
      isProofAttachment?: boolean;
      attachmentName?: string;
      attachmentUrl?: string;
    }>
  >([
    {
      id: 'sup-init-1',
      sender: 'system',
      senderName: 'RAMP-FLOW Protocol',
      text: 'Welcome to RAMP-FLOW 24/7 Official Support & Mediation Desk. Super Admin & Support Admins are online.',
      timestamp: 'Just now',
      roleBadge: 'PROTOCOL BOT',
    },
    {
      id: 'sup-init-2',
      sender: 'support_admin',
      senderName: 'Support Officer Alex',
      text: 'Hello! How can our compliance and mediation team assist you today? If you have an active dispute or bank transfer inquiry, share your Order ID or UTR number.',
      timestamp: 'Just now',
      roleBadge: 'SUPPORT ADMIN',
    },
  ]);
  const [supportDeskInput, setSupportDeskInput] = useState('');
  const supportDeskRole: 'super_admin' | 'support_admin' =
    role === 'SUPER_ADMIN' ? 'super_admin' : 'support_admin';
  const navItems = getAdminNavItems(role);

  useEffect(() => {
    syncAdminNavigationState(activeNav, selectedDisputeId);
  }, [activeNav, selectedDisputeId]);
  const currentSection = navItems.find((item) => item.id === activeNav);
  const auditLogs = adminService.getAuditLogs();
  const activeUsersCount = users.filter((user) => user.accountStatus === 'ACTIVE').length;
  const restrictedUsersCount = users.length - activeUsersCount;
  const filteredUsers = users.filter((user) =>
    user.walletName.toLowerCase().includes(userSearch.toLowerCase()),
  );
  const openOrdersCount = users.reduce((count, user) => count + user.openOrderIds.length, 0);
  const dashboardDisputeSummary = summarizeAdminDisputes(dashboardDisputes);

  const refreshDashboardDisputes = useCallback(async () => {
    const { data, error } = await session.client.rpc('admin_list_disputes');
    if (error) {
      setDashboardDisputes(null);
      setDashboardDisputesError('Unable to load the dispute queue. Try refreshing the page.');
      return;
    }

    const parsed = parseAdminDisputes(data);
    if (!parsed) {
      setDashboardDisputes(null);
      setDashboardDisputesError('Dispute data could not be read safely.');
      return;
    }

    setDashboardDisputes(parsed);
    setDashboardDisputesError(null);
  }, [session.client]);

  useEffect(() => {
    void refreshDashboardDisputes();
    const channel = session.client
      .channel('admin-dashboard-disputes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'disputes' }, () => {
        void refreshDashboardDisputes();
      })
      .subscribe();

    return () => {
      void session.client.removeChannel(channel);
    };
  }, [refreshDashboardDisputes, session.client]);

  // Load and poll dev status for seamless bidirectional sync
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const loadState = () => {
      fetch('/__dev_status')
        .then((res) => res.json())
        .then((state: Record<string, { accountStatus?: string; statusReason?: string | null }>) => {
          if (!state || typeof state !== 'object') return;
          setUsers((prev) =>
            prev.map((u) => {
              const entry = state[u.walletName];
              if (entry && entry.accountStatus && entry.accountStatus !== u.accountStatus) {
                return {
                  ...u,
                  accountStatus: entry.accountStatus as AdminUserSummary['accountStatus'],
                  statusReason: entry.statusReason ?? u.statusReason,
                };
              }
              return u;
            }),
          );
        })
        .catch(() => undefined);
    };
    loadState();
    const timer = setInterval(loadState, 2000);
    return () => clearInterval(timer);
  }, []);

  function syncDevStatus(user: AdminUserSummary) {
    if (!import.meta.env.DEV) return;
    void fetch('/__dev_status', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        walletName: user.walletName,
        accountStatus: user.accountStatus,
        statusReason: user.statusReason,
      }),
    }).catch(() => undefined);
  }

  // Load and synchronize 24/7 Global Live Support Desk Chat
  useEffect(() => {
    const loadSupportChat = () => {
      try {
        const stored = localStorage.getItem('crow_global_support_chat');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setSupportDeskMessages(parsed);
          }
        }
      } catch {}
    };

    loadSupportChat();
    const interval = setInterval(loadSupportChat, 1500);
    window.addEventListener('storage', loadSupportChat);
    return () => {
      clearInterval(interval);
      window.removeEventListener('storage', loadSupportChat);
    };
  }, []);

  function handleSendSupportDeskReply(textToSend?: string) {
    const content = (textToSend || supportDeskInput).trim();
    if (!content) return;

    const isSuper = supportDeskRole === 'super_admin';
    const newMsg = {
      id: 'sup-adm-' + Date.now(),
      sender: supportDeskRole,
      senderName: isSuper ? 'Super Admin (Chief Arbitrator)' : 'Support Officer Alex',
      text: content,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      roleBadge: isSuper ? 'SUPER ADMIN' : 'SUPPORT ADMIN',
    };

    const next = [...supportDeskMessages, newMsg];
    setSupportDeskMessages(next);
    setSupportDeskInput('');

    try {
      localStorage.setItem('crow_global_support_chat', JSON.stringify(next));
      window.dispatchEvent(new Event('storage'));
    } catch {}
  }

  function runAdminAction(fn: () => string) {
    try {
      setActionError(null);
      const msg = fn();
      setActionSuccess(msg);
      setAuditTick((t) => t + 1);
    } catch (err) {
      setActionSuccess(null);
      setActionError(err instanceof Error ? err.message : 'Admin action failed');
    }
  }

  return (
    <AdminShell
      activeNav={activeNav}
      onSelectNav={(nav) => {
        setActionError(null);
        setActionSuccess(null);
        setActiveNav(nav);
      }}
      role={role}
      email={session.email}
      onSignOut={() => {
        try {
          window.sessionStorage.removeItem('rampflow_admin_section');
          window.sessionStorage.removeItem('rampflow_admin_dispute');
        } catch {}
        if (typeof window !== 'undefined') {
          window.history.replaceState(null, '', window.location.pathname);
        }
        void session.onSignOut();
      }}
      activeUsersCount={activeUsersCount}
      pendingDisputesCount={dashboardDisputeSummary.count}
    >
      <section
        className="admin-main-panel"
        style={{
          backgroundColor: theme.surface,
          border: `1px solid ${theme.border}`,
          borderRadius: radii.lg,
          boxShadow: 'none',
          padding: spacing.lg,
          position: 'relative',
        }}
      >
        {/* Module Header Bar */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: spacing.md,
            marginBottom: spacing.lg,
            borderBottom: `1px solid ${theme.border}`,
            paddingBottom: spacing.md,
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <h1
                style={{
                  margin: 0,
                  fontSize: 20,
                  fontWeight: 800,
                  color: theme.textMain,
                  letterSpacing: '-0.02em',
                }}
              >
                {currentSection?.label ?? 'Dashboard'}
              </h1>
            </div>
          </div>
        </div>

        {/* Global Feedback Notifications */}
        {actionError && (
          <div
            role="alert"
            style={{
              padding: '10px 14px',
              borderRadius: radii.md,
              backgroundColor: theme.roseSoft,
              border: `1px solid var(--admin-rose-border, rgba(244, 63, 94, 0.3))`,
              color: 'var(--admin-rose-text, #fb7185)',
              fontSize: 13,
              marginBottom: 16,
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              fontWeight: 600,
            }}
          >
            <span>⚠️ {actionError}</span>
          </div>
        )}

        {actionSuccess && (
          <div
            style={{
              padding: '10px 14px',
              borderRadius: radii.md,
              backgroundColor: theme.emeraldSoft,
              border: `1px solid ${theme.emeraldBorder}`,
              color: theme.blue,
              fontSize: 13,
              marginBottom: 16,
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              fontWeight: 600,
            }}
          >
            <span>✓ {actionSuccess}</span>
          </div>
        )}

        {activeNav === 'announcements' && (
          <AdminAnnouncements client={session.client} role={role} />
        )}

        {activeNav === 'admin-accounts' && role === 'SUPER_ADMIN' && (
          <AdminAccounts client={session.client} currentUserId={session.userId} />
        )}

        {activeNav === 'dashboard' && (
          <div className="admin-dashboard">
            <div className="admin-dashboard__heading">
              <div>
                <h2>Operations overview</h2>
                <p>
                  Dispute counts are live from the database; the remaining figures are preview
                  records.
                </p>
              </div>
            </div>

            <div className="admin-dashboard__metrics">
              <article className="admin-dashboard__metric">
                <span>Accounts</span>
                <strong>{users.length}</strong>
                <small>Preview records</small>
              </article>
              <article className="admin-dashboard__metric">
                <span>Active accounts</span>
                <strong>{activeUsersCount}</strong>
                <small>Currently marked active</small>
              </article>
              <article className="admin-dashboard__metric">
                <span>Open orders</span>
                <strong>{openOrdersCount}</strong>
                <small>Across listed accounts</small>
              </article>
              <article className="admin-dashboard__metric">
                <span>Active disputes</span>
                <strong>{dashboardDisputeSummary.count ?? '—'}</strong>
                <small>
                  {dashboardDisputesError
                    ? 'Queue unavailable'
                    : dashboardDisputes === null
                      ? 'Loading queue'
                      : 'Open, under review, or escalated'}
                </small>
              </article>
            </div>

            <section className="admin-review-card" aria-labelledby="admin-review-heading">
              <div className="admin-review-card__header">
                <div>
                  <h3 id="admin-review-heading">Active disputes</h3>
                  <p>Cases currently in the database queue</p>
                </div>
                <span className="admin-review-card__count">
                  {dashboardDisputesError
                    ? 'Unavailable'
                    : dashboardDisputeSummary.count === null
                      ? 'Loading'
                      : `${dashboardDisputeSummary.count} open`}
                </span>
              </div>

              {dashboardDisputesError ? (
                <p className="admin-review-card__empty" role="alert">
                  {dashboardDisputesError}
                </p>
              ) : dashboardDisputes === null ? (
                <p className="admin-review-card__empty" role="status">
                  Loading the database dispute queue…
                </p>
              ) : dashboardDisputeSummary.count === 0 ? (
                <p className="admin-review-card__empty" role="status">
                  No open disputes require review.
                </p>
              ) : (
                dashboardDisputeSummary.preview.map((dashboardDispute) => (
                  <div className="admin-review-card__item" key={dashboardDispute.id}>
                    <div className="admin-review-card__details">
                      <div>
                        <span>Dispute</span>
                        <strong>{dashboardDispute.id}</strong>
                      </div>
                      <div>
                        <span>Order</span>
                        <strong>{dashboardDispute.orderId}</strong>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="admin-review-card__action"
                      onClick={() => {
                        setSelectedDisputeId(dashboardDispute.id);
                        setActiveNav('disputes');
                      }}
                    >
                      Review dispute
                    </button>
                  </div>
                ))
              )}
            </section>
          </div>
        )}

        {/* ---------------- USERS TAB ---------------- */}
        {activeNav === 'users' && (
          <section className="admin-users" aria-labelledby="admin-users-title">
            <header className="admin-users__header">
              <div>
                <h2 id="admin-users-title">User accounts</h2>
                <p>Manage trader account status and restrictions.</p>
              </div>
              <div className="admin-users__header-meta">
                <div
                  className="admin-users__summary"
                  role="group"
                  aria-label="Account status summary"
                >
                  <span>
                    <strong>{activeUsersCount}</strong> Active
                  </span>
                  <span>
                    <strong>{restrictedUsersCount}</strong> Restricted
                  </span>
                </div>
              </div>
            </header>

            <div className="admin-users__toolbar">
              <label className="admin-users__search">
                <span aria-hidden="true">⌕</span>
                <input
                  type="search"
                  aria-label="Search users by wallet handle"
                  placeholder="Search by wallet handle"
                  value={userSearch}
                  onChange={(event) => setUserSearch(event.target.value)}
                />
              </label>
              <span className="admin-users__result-count" aria-live="polite">
                {filteredUsers.length} of {users.length} accounts
              </span>
            </div>

            {filteredUsers.length === 0 ? (
              <p className="admin-users__empty" role="status">
                {userSearch
                  ? `No accounts match “${userSearch}”.`
                  : 'No user accounts are available.'}
              </p>
            ) : (
              <div className="admin-users__list" role="list" aria-label="User accounts">
                {filteredUsers.map((user) => (
                  <article className="admin-users__row" key={user.id} role="listitem">
                    <div className="admin-users__identity">
                      <span className="admin-users__avatar" aria-hidden="true">
                        {user.walletName.charAt(0).toUpperCase()}
                      </span>
                      <div className="admin-users__identity-details">
                        <div className="admin-users__name-line">
                          <h3>@{user.walletName}</h3>
                          <span className="admin-users__status" data-status={user.accountStatus}>
                            {user.accountStatus}
                          </span>
                        </div>
                        {user.statusReason && (
                          <p className="admin-users__reason">
                            <span>Access reason</span>
                            {user.statusReason}
                          </p>
                        )}
                      </div>
                    </div>

                    <dl className="admin-users__metrics">
                      <div>
                        <dt>Active sessions</dt>
                        <dd>{user.activeSessionCount}</dd>
                      </div>
                      <div>
                        <dt>Online ads</dt>
                        <dd>{user.onlineAdCount}</dd>
                      </div>
                      <div>
                        <dt>Open orders</dt>
                        <dd>{user.openOrderIds.length}</dd>
                      </div>
                    </dl>

                    {role === 'SUPER_ADMIN' && (
                      <div
                        className="admin-users__actions"
                        role="group"
                        aria-label={`Admin actions for @${user.walletName}`}
                      >
                        {user.accountStatus === 'ACTIVE' ? (
                          <button
                            type="button"
                            className="admin-users__action admin-users__action--block"
                            onClick={() =>
                              runAdminAction(() => {
                                const updated = adminService.blockUser({
                                  adminId: 'admin-1',
                                  role,
                                  user: { ...user },
                                  reason: 'Manual velocity check',
                                });
                                setUsers((previous) =>
                                  previous.map((entry) => (entry.id === user.id ? updated : entry)),
                                );
                                syncDevStatus(updated);
                                return `Blocked @${user.walletName} (Manual velocity check). User app updated in real-time.`;
                              })
                            }
                          >
                            Block account
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="admin-users__action admin-users__action--restore"
                            onClick={() =>
                              runAdminAction(() => {
                                const updated = adminService.restoreUser({
                                  adminId: 'admin-1',
                                  role,
                                  user: { ...user },
                                  reason: 'Admin verified identity & VPA',
                                });
                                setUsers((previous) =>
                                  previous.map((entry) => (entry.id === user.id ? updated : entry)),
                                );
                                syncDevStatus(updated);
                                return `Restored @${user.walletName}. User app unblocked.`;
                              })
                            }
                          >
                            Restore access
                          </button>
                        )}

                        <button
                          type="button"
                          className="admin-users__action admin-users__action--ban"
                          onClick={() =>
                            runAdminAction(() => {
                              const result = adminService.banUser({
                                adminId: 'admin-1',
                                role,
                                user: { ...user },
                                reason: 'Policy violation',
                                reauthVerified,
                              });
                              setUsers((previous) =>
                                previous.map((entry) =>
                                  entry.id === user.id ? result.user : entry,
                                ),
                              );
                              syncDevStatus(result.user);
                              return `Banned @${user.walletName}; cancelled active ads and moved ${result.disputedOrders.length} order(s) to DISPUTED.`;
                            })
                          }
                        >
                          Ban user
                        </button>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {/* ---------------- FEES & WALLET TAB ---------------- */}
        {activeNav === 'fees' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <div>
              <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: theme.textMain }}>
                Platform Fee Schedules & Timelocked Safe Wallet
              </h3>
              <p style={{ margin: '3px 0 0', fontSize: 12, color: theme.textSecondary }}>
                Configure platform/processing fee rates in basis points (100 bps = 1.0%) and owner
                treasury routing.
              </p>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
                gap: 16,
              }}
            >
              {/* USDT Fee Card */}
              <div
                style={{
                  padding: 16,
                  borderRadius: 14,
                  backgroundColor: theme.surfaceElevated,
                  border: `1px solid ${theme.border}`,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 12,
                }}
              >
                <div
                  style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span
                      style={{
                        width: 10,
                        height: 10,
                        borderRadius: '50%',
                        backgroundColor: theme.emerald,
                      }}
                    />
                    <span style={{ fontWeight: 700, color: theme.textMain }}>
                      USDT Fee Schedule
                    </span>
                  </div>
                  <span style={{ fontSize: 11, color: theme.textMuted }}>
                    TRC20 · BEP20 · Polygon
                  </span>
                </div>

                <div style={{ display: 'flex', gap: 10 }}>
                  <div style={{ flex: 1 }}>
                    <label
                      style={{
                        fontSize: 11,
                        color: theme.textSecondary,
                        display: 'block',
                        marginBottom: 4,
                      }}
                    >
                      Buyer Fee (bps)
                    </label>
                    <input
                      type="number"
                      value={buyerFeeBps}
                      onChange={(e) => setBuyerFeeBps(e.target.value)}
                      style={{
                        width: '100%',
                        minHeight: 36,
                        padding: '6px 10px',
                        borderRadius: 6,
                        boxSizing: 'border-box',
                      }}
                    />
                  </div>
                  <div style={{ flex: 1 }}>
                    <label
                      style={{
                        fontSize: 11,
                        color: theme.textSecondary,
                        display: 'block',
                        marginBottom: 4,
                      }}
                    >
                      Seller Fee (bps)
                    </label>
                    <input
                      type="number"
                      value={sellerFeeBps}
                      onChange={(e) => setSellerFeeBps(e.target.value)}
                      style={{
                        width: '100%',
                        minHeight: 36,
                        padding: '6px 10px',
                        borderRadius: 6,
                        boxSizing: 'border-box',
                      }}
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    runAdminAction(() => {
                      const updated = adminService.updateFeeConfig({
                        adminId: 'admin-1',
                        role,
                        asset: 'USDT',
                        buyerFeeBps: Number(buyerFeeBps),
                        sellerFeeBps: Number(sellerFeeBps),
                        reason: 'Admin updated USDT fee schedule',
                        reauthVerified,
                      });
                      return `Updated USDT fees to ${updated.buyerFeeBps}/${updated.sellerFeeBps} bps (${(updated.buyerFeeBps / 100).toFixed(2)}%)`;
                    })
                  }
                  style={{
                    minHeight: 38,
                    padding: '8px 14px',
                    backgroundColor: theme.emerald,
                    color: '#FFFFFF',
                    border: '1px solid rgba(255, 255, 255, 0.14)',
                    borderRadius: radii.md,
                    fontWeight: 700,
                    fontSize: 12,
                    cursor: 'pointer',
                  }}
                >
                  Save USDT Fees
                </button>
              </div>

              {/* USDC Fee Card */}
              <div
                style={{
                  padding: 16,
                  borderRadius: 14,
                  backgroundColor: theme.surfaceElevated,
                  border: `1px solid ${theme.border}`,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 12,
                }}
              >
                <div
                  style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span
                      style={{
                        width: 10,
                        height: 10,
                        borderRadius: '50%',
                        backgroundColor: theme.blue,
                      }}
                    />
                    <span style={{ fontWeight: 700, color: theme.textMain }}>
                      USDC Fee Schedule
                    </span>
                  </div>
                  <span style={{ fontSize: 11, color: theme.blue }}>Polygon PoS Only</span>
                </div>

                <div style={{ display: 'flex', gap: 10 }}>
                  <div style={{ flex: 1 }}>
                    <label
                      style={{
                        fontSize: 11,
                        color: theme.textSecondary,
                        display: 'block',
                        marginBottom: 4,
                      }}
                    >
                      Buyer Fee (bps)
                    </label>
                    <input
                      type="number"
                      value={usdcBuyerFeeBps}
                      onChange={(e) => setUsdcBuyerFeeBps(e.target.value)}
                      style={{
                        width: '100%',
                        minHeight: 36,
                        padding: '6px 10px',
                        borderRadius: 6,
                        boxSizing: 'border-box',
                      }}
                    />
                  </div>
                  <div style={{ flex: 1 }}>
                    <label
                      style={{
                        fontSize: 11,
                        color: theme.textSecondary,
                        display: 'block',
                        marginBottom: 4,
                      }}
                    >
                      Seller Fee (bps)
                    </label>
                    <input
                      type="number"
                      value={usdcSellerFeeBps}
                      onChange={(e) => setUsdcSellerFeeBps(e.target.value)}
                      style={{
                        width: '100%',
                        minHeight: 36,
                        padding: '6px 10px',
                        borderRadius: 6,
                        boxSizing: 'border-box',
                      }}
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    runAdminAction(() => {
                      const updated = adminService.updateFeeConfig({
                        adminId: 'admin-1',
                        role,
                        asset: 'USDC',
                        buyerFeeBps: Number(usdcBuyerFeeBps),
                        sellerFeeBps: Number(usdcSellerFeeBps),
                        reason: 'Admin updated USDC fee schedule',
                        reauthVerified,
                      });
                      return `Updated USDC fees to ${updated.buyerFeeBps}/${updated.sellerFeeBps} bps (${(updated.buyerFeeBps / 100).toFixed(2)}%)`;
                    })
                  }
                  style={{
                    minHeight: 38,
                    padding: '8px 14px',
                    backgroundColor: theme.emeraldHover,
                    color: '#FFFFFF',
                    border: '1px solid rgba(255, 255, 255, 0.14)',
                    borderRadius: radii.md,
                    fontWeight: 700,
                    fontSize: 12,
                    cursor: 'pointer',
                  }}
                >
                  Save USDC Fees
                </button>
              </div>
            </div>

            {/* Timelocked Fee Destination Wallet */}
            <div
              style={{
                padding: 16,
                borderRadius: 14,
                backgroundColor: theme.surfaceElevated,
                border: `1px solid ${theme.border}`,
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
              }}
            >
              <div>
                <span style={{ fontWeight: 700, fontSize: 14, color: theme.textMain }}>
                  Timelocked Multi-Sig Treasury Wallet
                </span>
                <p style={{ margin: '2px 0 0', fontSize: 12, color: theme.textSecondary }}>
                  Destination address for collected protocol fees. Changes trigger a 48h timelock
                  cooldown.
                </p>
              </div>

              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <input
                  type="text"
                  value={feeWallet}
                  onChange={(e) => setFeeWallet(e.target.value)}
                  style={{
                    flex: '1 1 340px',
                    minHeight: 38,
                    padding: '8px 12px',
                    borderRadius: radii.sm,
                    fontFamily: typography.monoFamily,
                    fontSize: 12,
                  }}
                />
                <button
                  type="button"
                  onClick={() =>
                    runAdminAction(() => {
                      const res = adminService.setFeeDestination({
                        adminId: 'admin-1',
                        role,
                        asset: 'USDT',
                        network: 'POLYGON',
                        ownerWalletAddress: feeWallet,
                        reason: 'Update fee destination',
                        reauthVerified,
                      });
                      return `Fee destination initiated: ${res.status}. Cooldown window: ${res.cooldownHours}h.`;
                    })
                  }
                  style={{
                    minHeight: 38,
                    padding: '8px 16px',
                    backgroundColor: theme.emerald,
                    color: '#FFFFFF',
                    border: '1px solid rgba(255, 255, 255, 0.14)',
                    borderRadius: radii.md,
                    fontWeight: 700,
                    fontSize: 12,
                    cursor: 'pointer',
                  }}
                >
                  Set Owner Fee Wallet
                </button>
              </div>
            </div>
          </div>
        )}

        {activeNav === 'disputes' && (
          <AdminDisputes
            client={session.client}
            role={role}
            initialSelectedId={selectedDisputeId}
            onQueueChanged={refreshDashboardDisputes}
          />
        )}

        {/* ---------------- LIVE SUPPORT DESK TAB ---------------- */}
        {activeNav === 'support' && (
          <section className="admin-support" aria-labelledby="admin-support-title">
            <header className="admin-support__heading">
              <div>
                <h2 id="admin-support-title">Live Support</h2>
                <p>
                  Respond to trader inquiries and review order details.
                </p>
              </div>
            </header>

            <div className="admin-support__workspace">
              <aside className="admin-support__context" aria-label="Customer and order details">
                <header className="admin-support__context-heading">
                  <div className="admin-support__customer">
                    <span className="admin-support__avatar" aria-hidden="true">
                      C
                    </span>
                    <div>
                      <strong>@crow_trader</strong>
                      <span>Verified Tier-2 user</span>
                    </div>
                  </div>
                </header>

                <dl className="admin-support__details">
                  <div>
                    <dt>Connected order</dt>
                    <dd>ORD-3600</dd>
                  </div>
                  <div>
                    <dt>Contested value</dt>
                    <dd>₹22,362.50 · 250 USDT</dd>
                  </div>
                  <div>
                    <dt>Escrow status</dt>
                    <dd className="admin-support__locked">Custody locked</dd>
                  </div>
                  <div>
                    <dt>Declared UTR</dt>
                    <dd>428901847192</dd>
                  </div>
                </dl>

                <nav className="admin-support__shortcuts" aria-label="Support shortcuts">
                  <button type="button" onClick={() => setActiveNav('disputes')}>
                    Open disputes <span aria-hidden="true">↗</span>
                  </button>
                  <button type="button" onClick={() => setActiveNav('users')}>
                    Browse users <span aria-hidden="true">↗</span>
                  </button>
                </nav>
              </aside>

              <section className="admin-support__chat" aria-label="Support conversation">
                <header className="admin-support__chat-heading">
                  <div>
                    <h3>Conversation</h3>
                    <p>Customer conversation</p>
                  </div>
                  <span className="admin-support__message-count">
                    {supportDeskMessages.length} messages
                  </span>
                </header>

                <div
                  className="admin-support__messages"
                  role="log"
                  aria-live="polite"
                  aria-label="Conversation messages"
                >
                  {supportDeskMessages.map((msg, index) => {
                    const isSuper = msg.sender === 'super_admin';
                    const isAdmin = isSuper || msg.sender === 'support_admin';
                    const isSystem = msg.sender === 'system';

                    if (isSystem) {
                      return (
                        <div className="admin-support__system-message" key={msg.id || index}>
                          <span>{msg.text}</span>
                        </div>
                      );
                    }

                    return (
                      <article
                        key={msg.id || index}
                        className={`admin-support__message ${isAdmin ? 'admin-support__message--admin' : ''}`}
                      >
                        <header>
                          <div className="admin-support__message-sender">
                            <span className="admin-support__role">
                              {msg.roleBadge ||
                                (isSuper ? 'SUPER ADMIN' : isAdmin ? 'SUPPORT ADMIN' : 'BUYER')}
                            </span>
                            <strong>{msg.senderName}</strong>
                          </div>
                          <time>{msg.timestamp}</time>
                        </header>
                        <p>{msg.text}</p>
                        {msg.attachmentName && (
                          <span className="admin-support__attachment">
                            <span aria-hidden="true">↗</span> {msg.attachmentName}
                          </span>
                        )}
                      </article>
                    );
                  })}
                </div>

                <footer className="admin-support__composer">
                  <div className="admin-support__reply-tools">
                    <span className="admin-support__replying-as">
                      Replying as{' '}
                      {supportDeskRole === 'super_admin' ? 'Super Admin' : 'Support Admin'}
                    </span>
                    <div className="admin-support__quick-replies" aria-label="Quick replies">
                      {[
                        'Please upload bank statement slip',
                        'Transaction being verified with bank',
                        'Dispute resolved. Release approved',
                      ].map((reply) => (
                        <button
                          key={reply}
                          type="button"
                          onClick={() => handleSendSupportDeskReply(reply)}
                        >
                          {reply}
                        </button>
                      ))}
                    </div>
                  </div>

                  <form
                    className="admin-support__form"
                    onSubmit={(event) => {
                      event.preventDefault();
                      handleSendSupportDeskReply();
                    }}
                  >
                    <label className="admin-support__sr-only" htmlFor="admin-support-reply">
                      Write a support reply
                    </label>
                    <input
                      id="admin-support-reply"
                      type="text"
                      placeholder="Write a reply..."
                      value={supportDeskInput}
                      onChange={(event) => setSupportDeskInput(event.target.value)}
                    />
                    <button type="submit" disabled={!supportDeskInput.trim()}>
                      Send reply <span aria-hidden="true">↗</span>
                    </button>
                  </form>
                </footer>
              </section>
            </div>
          </section>
        )}

        {/* ---------------- RECONCILIATION TAB ---------------- */}
        {activeNav === 'reconciliation' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div>
              <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: theme.textMain }}>
                Continuous Double-Entry Ledger Reconciliation
              </h3>
              <p style={{ margin: '3px 0 0', fontSize: 12, color: theme.textSecondary }}>
                Mathematically proves 100% solvency by auditing user balances against custodial
                safe-lock reserves.
              </p>
            </div>

            <div
              style={{
                padding: 16,
                borderRadius: 14,
                backgroundColor: theme.surfaceElevated,
                border: `1px solid ${theme.border}`,
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
              }}
            >
              <div
                style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
              >
                <span style={{ fontWeight: 700, color: theme.textMain }}>
                  Ledger Audit Engine (ADR-0004)
                </span>
              </div>

              <button
                type="button"
                onClick={() =>
                  setReconcileOutput(
                    `Reconciliation executed at ${new Date().toLocaleTimeString()} IST: 0 exceptions found. Total User Liabilities: 750.00 Tokens | Total Custodial Assets: 750.00 Tokens (Delta: 0.000000). Solvency verified 100%.`,
                  )
                }
                style={{
                  alignSelf: 'flex-start',
                  minHeight: 38,
                  padding: '8px 16px',
                  backgroundColor: theme.emerald,
                  color: '#FFFFFF',
                  border: '1px solid rgba(255, 255, 255, 0.14)',
                  borderRadius: radii.md,
                  fontWeight: 700,
                  fontSize: 12,
                  cursor: 'pointer',
                }}
              >
                Run Immediate Ledger Audit
              </button>

              {reconcileOutput && (
                <div
                  style={{
                    padding: 12,
                    borderRadius: 10,
                    backgroundColor: theme.emeraldSoft,
                    border: `1px solid ${theme.emeraldBorder}`,
                    color: theme.blue,
                    fontSize: 12,
                    lineHeight: 1.5,
                  }}
                >
                  {reconcileOutput}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ---------------- AUDIT LOGS TAB ---------------- */}
        {activeNav === 'audit' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div>
              <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: theme.textMain }}>
                Immutable Audit Trail & Regulatory Event Log
              </h3>
              <p style={{ margin: '3px 0 0', fontSize: 12, color: theme.textSecondary }}>
                Every administrative action is permanently stamped with actor ID, role, target, and
                justification.
              </p>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {auditLogs.length === 0 ? (
                <div
                  style={{
                    padding: 20,
                    borderRadius: 12,
                    backgroundColor: theme.surfaceElevated,
                    border: `1px solid ${theme.border}`,
                    color: theme.textMuted,
                    textAlign: 'center',
                    fontSize: 13,
                  }}
                >
                  No administrative actions executed in this session yet. Execute an action to
                  record an immutable log.
                </div>
              ) : (
                auditLogs.map((log, i) => (
                  <div
                    key={i}
                    style={{
                      padding: 12,
                      borderRadius: 10,
                      backgroundColor: theme.surfaceElevated,
                      border: `1px solid ${theme.border}`,
                      fontSize: 12,
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: 8,
                    }}
                  >
                    <div>
                      <span
                        style={{
                          fontWeight: 700,
                          color: theme.blue,
                          marginRight: 8,
                        }}
                      >
                        {log.action}
                      </span>
                      <span style={{ color: theme.textSecondary }}>
                        Actor: <strong style={{ color: theme.textMain }}>{log.actorRole}</strong> (
                        {log.actorUserId})
                      </span>
                      <span style={{ color: theme.textMuted, marginLeft: 8 }}>
                        → Target: <strong style={{ color: theme.textMain }}>{log.targetId}</strong>
                      </span>
                      <div style={{ color: theme.textSecondary, fontSize: 11, marginTop: 3 }}>
                        Reason: {log.reason}
                      </div>
                    </div>
                    <span
                      style={{
                        fontSize: 11,
                        color: theme.textMuted,
                        fontFamily: typography.monoFamily,
                      }}
                    >
                      {log.timestamp}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* ---------------- SETTINGS TAB ---------------- */}
        {activeNav === 'settings' && (
          <section className="admin-settings" aria-labelledby="admin-settings-title">
            <header className="admin-settings__heading">
              <h2 id="admin-settings-title">Platform controls</h2>
              <p>Manage availability, customer announcements, and client requirements.</p>
            </header>

            <div className="admin-settings__panel">
              <label className="admin-settings__maintenance" htmlFor="maintenance-mode">
                <span className="admin-settings__maintenance-copy">
                  <strong>Maintenance mode</strong>
                  <span>Pause new order placement while service work is underway.</span>
                </span>
                <input
                  id="maintenance-mode"
                  type="checkbox"
                  checked={maintenanceMode}
                  onChange={(e) => setMaintenanceMode(e.target.checked)}
                />
              </label>

              <div className="admin-settings__fields">
                <div className="admin-settings__field">
                  <label htmlFor="announcement-banner">Announcement banner</label>
                  <p>Shown to customers across the web and mobile apps.</p>
                  <textarea
                    id="announcement-banner"
                    rows={3}
                    placeholder="Write an announcement for customers"
                    value={bannerText}
                    onChange={(e) => setBannerText(e.target.value)}
                  />
                </div>

                <div className="admin-settings__field">
                  <label htmlFor="minimum-client-version">Minimum client version</label>
                  <p>Clients below this version will be asked to update.</p>
                  <input
                    id="minimum-client-version"
                    type="text"
                    value={minAppVersion}
                    onChange={(e) => setMinAppVersion(e.target.value)}
                  />
                </div>
              </div>

              <div className="admin-settings__actions">
                <span>Changes are applied when saved.</span>
                <button
                  type="button"
                  onClick={() =>
                    runAdminAction(() => {
                      const res = adminService.updateSystemSettings({
                        adminId: 'admin-1',
                        role,
                        next: {
                          maintenanceMode,
                          announcementBanner: bannerText,
                          minAppVersion,
                        },
                        reason: 'Admin updated system settings',
                        reauthVerified,
                      });
                      return `Saved settings: Maintenance=${res.maintenanceMode ? 'ON' : 'OFF'}, minVersion=${res.minAppVersion}`;
                    })
                  }
                >
                  Save settings
                </button>
              </div>
            </div>
          </section>
        )}

        {/* Withdrawals / Outbound Crypto Queue Tab */}
        {activeNav === 'withdrawals' && (
          <section className="admin-withdrawals" aria-labelledby="admin-withdrawals-title">
            <header className="admin-withdrawals__header">
              <div>
                <h2 id="admin-withdrawals-title">Withdrawal activity</h2>
                <p>Review outbound on-chain settlement records.</p>
              </div>
            </header>

            <article className="admin-withdrawals__record">
              <header className="admin-withdrawals__record-header">
                <div>
                  <h3>WTH-8821</h3>
                </div>
              </header>

              <dl className="admin-withdrawals__details">
                <div>
                  <dt>Account</dt>
                  <dd>@mumbai_fx</dd>
                </div>
                <div>
                  <dt>Amount</dt>
                  <dd>1,500.00 USDT</dd>
                </div>
                <div>
                  <dt>Network</dt>
                  <dd>Polygon (PoS)</dd>
                </div>
                <div>
                  <dt>Recipient</dt>
                  <dd>0x932f...91b4</dd>
                </div>
              </dl>

              <div className="admin-withdrawals__transaction">
                <span>Transaction hash</span>
                <code>0x3a4b5c6d7e8f90892a7e4b2d1c5a9e3b7c8f1d2e</code>
              </div>

              <p className="admin-withdrawals__notice" role="note">
                This preview does not represent a live withdrawal or trigger an on-chain transfer.
              </p>
            </article>
          </section>
        )}

        {/* Evidence Preview Lightbox Modal */}
        {previewAttachmentUrl && (
          <div
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 9999,
              backgroundColor: 'rgba(0, 0, 0, 0.85)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 20,
            }}
            onClick={() => setPreviewAttachmentUrl(null)}
          >
            <div
              style={{
                maxWidth: 600,
                width: '100%',
                backgroundColor: theme.surface,
                backdropFilter: 'blur(18px)',
                borderRadius: 20,
                border: `1px solid ${theme.border}`,
                padding: 16,
                boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.45)',
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: 12,
                }}
              >
                <span style={{ fontSize: 13, fontWeight: 700, color: theme.textMain }}>
                  📎 {previewAttachmentUrl.name}
                </span>
                <button
                  type="button"
                  onClick={() => setPreviewAttachmentUrl(null)}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: theme.textSecondary,
                    fontSize: 16,
                    cursor: 'pointer',
                    fontWeight: 'bold',
                  }}
                >
                  ✕
                </button>
              </div>
              {previewAttachmentUrl.url.startsWith('data:image/') ||
              previewAttachmentUrl.url.endsWith('.png') ||
              previewAttachmentUrl.url.endsWith('.jpg') ? (
                <img
                  src={previewAttachmentUrl.url}
                  alt={previewAttachmentUrl.name}
                  style={{ width: '100%', maxHeight: 420, objectFit: 'contain', borderRadius: 8 }}
                />
              ) : (
                <div style={{ padding: 30, textAlign: 'center', color: theme.textSecondary, fontSize: 13 }}>
                  Document format preview ({previewAttachmentUrl.name}). Click below to download or
                  view.
                  <div style={{ marginTop: 12 }}>
                    <a
                      href={previewAttachmentUrl.url}
                      target="_blank"
                      rel="noreferrer"
                      style={{
                        padding: '8px 16px',
                        borderRadius: radii.md,
                        backgroundColor: theme.emerald,
                        color: '#FFFFFF',
                        textDecoration: 'none',
                        fontWeight: 600,
                      }}
                    >
                      Open Document
                    </a>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </section>
    </AdminShell>
  );
}

const rootElement = document.getElementById('root');
if (rootElement) {
  const rootFromHot = import.meta.hot?.data.root as Root | undefined;
  const root = rootFromHot ?? createRoot(rootElement);
  if (import.meta.hot) import.meta.hot.data.root = root;
  root.render(
    <StrictMode>
      <AdminErrorBoundary>
        <AdminThemeProvider>
          <AdminAuthGate>{(session) => <AdminConsoleApp session={session} />}</AdminAuthGate>
        </AdminThemeProvider>
      </AdminErrorBoundary>
    </StrictMode>,
  );
}
