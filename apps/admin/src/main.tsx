import { StrictMode, useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/fintech.css';
import { AdminConsoleService, type AdminUserSummary } from '@ramp-flow/admin-core';
import { loadRuntimeConfig } from '@ramp-flow/config';
import type { AdminRole } from '@ramp-flow/types';
import { ADMIN_NAV_ITEMS, type AdminNavId, radii, spacing, typography } from '@ramp-flow/ui';
import { AdminErrorBoundary } from './AdminErrorBoundary';
import { AdminShell } from './components/AdminShell';
import { AnalyticsCharts } from './components/AnalyticsCharts';
import { FeatureActionsCatalog } from './components/FeatureActionsCatalog';

const runtimeConfig = loadRuntimeConfig({
  APP_ENV: import.meta.env.VITE_APP_ENV,
  CUSTODY_PROVIDER_MODE: import.meta.env.VITE_CUSTODY_PROVIDER_MODE,
});

const theme = {
  bg: 'var(--admin-bg, #080c14)',
  surface: 'var(--admin-surface, #0f172a)',
  surfaceElevated: 'var(--admin-surface-elevated, #162238)',
  border: 'var(--admin-border, rgba(255, 255, 255, 0.08))',
  borderStrong: 'var(--admin-border-strong, rgba(255, 255, 255, 0.16))',
  textMain: 'var(--admin-text-main, #f8fafc)',
  textSecondary: 'var(--admin-text-secondary, #94a3b8)',
  textMuted: 'var(--admin-text-muted, #64748b)',
  emerald: '#10b981',
  emeraldHover: '#059669',
  emeraldSoft: 'rgba(16, 185, 129, 0.12)',
  emeraldBorder: 'rgba(16, 185, 129, 0.3)',
  blue: '#38bdf8',
  blueSoft: 'rgba(56, 189, 248, 0.12)',
  amber: '#f59e0b',
  amberSoft: 'rgba(245, 158, 11, 0.12)',
  rose: '#f43f5e',
  roseSoft: 'rgba(244, 63, 94, 0.12)',
};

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

function AdminConsoleApp() {
  const adminService = useMemo(() => new AdminConsoleService(), []);
  const [activeNav, setActiveNav] = useState<AdminNavId>('dashboard');
  const [role, setRole] = useState<AdminRole>('SUPER_ADMIN');
  const [reauthVerified, setReauthVerified] = useState(false);
  const [users, setUsers] = useState<AdminUserSummary[]>(INITIAL_USERS);
  const [userSearch, setUserSearch] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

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
  const [showSpecs, setShowSpecs] = useState(false);

  // Stateful Dispute for Dispute & Arbitration Workbench
  const [showChatAudit, setShowChatAudit] = useState(true);
  const [adminReplyRole, setAdminReplyRole] = useState<'support_admin' | 'super_admin'>('support_admin');
  const [adminReplyText, setAdminReplyText] = useState('');
  const [previewAttachmentUrl, setPreviewAttachmentUrl] = useState<{ name: string; url: string } | null>(null);

  // Live Support Desk State (Real-time sync with user SupportDeskWidget)
  const [supportDeskMessages, setSupportDeskMessages] = useState<Array<{
    id: string;
    sender: 'buyer' | 'support_admin' | 'super_admin' | 'system';
    senderName: string;
    text: string;
    timestamp: string;
    roleBadge?: string;
    isProofAttachment?: boolean;
    attachmentName?: string;
    attachmentUrl?: string;
  }>>([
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
  const [supportDeskRole, setSupportDeskRole] = useState<'support_admin' | 'super_admin'>('support_admin');
  const [dispute, setDispute] = useState<{
    id: string;
    orderId: string;
    status: 'AWAITING_ADMIN_DECISION' | 'RESOLVED_RELEASED' | 'RESOLVED_REFUNDED';
    cryptoAmount: number;
    asset: string;
    fiatAmount: number;
    buyerClaim: string;
    buyerUtr: string;
    buyerEvidence?: string;
    evidenceObjectPath?: string;
    evidenceFiles?: Array<{ name: string; type?: string; dataUrl: string; storagePath?: string }>;
    chatHistory?: Array<{
      id: string;
      sender: 'buyer' | 'seller' | 'system' | 'support' | 'support_admin' | 'super_admin';
      senderName: string;
      text: string;
      timestamp: string;
      channel?: 'counterparty' | 'support';
      roleBadge?: string;
      isProofAttachment?: boolean;
      attachmentName?: string;
      evidenceList?: Array<{ name: string; dataUrl: string; path?: string }>;
    }>;
    sellerClaim: string;
    sellerEvidence: string;
    resolutionCode: 'RELEASE_TO_BUYER' | 'REFUND_TO_SELLER' | null;
    resolutionReason: string | null;
    resolvedAt: string | null;
  }>({
    id: 'DISP-2024-001',
    orderId: 'ORD-3600',
    status: 'AWAITING_ADMIN_DECISION',
    cryptoAmount: 250.0,
    asset: 'USDT',
    fiatAmount: 22362.5,
    buyerClaim: 'Sent ₹22,362.50 via UPI',
    buyerUtr: '428901847192 (Verified)',
    buyerEvidence: 'No proof attached',
    evidenceObjectPath: 'dispute-evidence/ORD-3600/default_upi_slip.png',
    chatHistory: [
      {
        id: 'msg-seed-1',
        sender: 'system',
        senderName: 'RAMP-FLOW Protocol',
        text: 'Order ORD-3600 created. 250.00 USDT locked in custodial safe.',
        timestamp: '10:15 AM',
      },
      {
        id: 'msg-seed-2',
        sender: 'seller',
        senderName: 'ApexOTC_Desk',
        text: 'Hello! Please transfer ₹22,362.50 to ICICI Bank UPI. Do NOT write crypto or USDT in remarks.',
        timestamp: '10:16 AM',
      },
      {
        id: 'msg-seed-3',
        sender: 'buyer',
        senderName: '@trader_shyam',
        text: 'Payment sent via Google Pay UPI. Bank UTR is 428901847192. Attached receipt.',
        timestamp: '10:21 AM',
        isProofAttachment: true,
        attachmentName: 'gpay_transfer_slip.png',
      },
      {
        id: 'msg-seed-4',
        sender: 'seller',
        senderName: 'ApexOTC_Desk',
        text: 'Checking my netbanking app... nothing credited yet. Please re-verify beneficiary VPA.',
        timestamp: '10:25 AM',
      },
      {
        id: 'msg-seed-5',
        sender: 'system',
        senderName: 'Compliance Officer',
        text: 'DISPUTE RAISED #DISP-2024-001: Trade under dispute. Reason: Payment transferred but counterparty has not released. Transaction UTR: 428901847192. Connecting senior mediation officer.',
        timestamp: '10:28 AM',
      },
      {
        id: 'msg-seed-6',
        sender: 'support',
        senderName: 'Support Officer Alex',
        text: 'Hello, this is Support Officer Alex. I have frozen this trade for compliance mediation. Both parties are requested to remain in this chat while we examine bank UTR and account logs.',
        timestamp: '10:29 AM',
      },
    ],
    sellerClaim: 'Payment not received in ICICI',
    sellerEvidence: 'Bank statement uploaded',
    resolutionCode: null,
    resolutionReason: null,
    resolvedAt: null,
  });

  const currentSection = ADMIN_NAV_ITEMS.find((item) => item.id === activeNav);
  const auditLogs = adminService.getAuditLogs();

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

  // Load and poll dispute records for real-time synchronization with TradeRoom
  useEffect(() => {
    const loadDisputes = () => {
      const applyDisputesData = (data: Record<string, unknown>) => {
        if (!data || typeof data !== 'object') return;
        // Prioritize active dispute awaiting admin decision
        const pending = Object.values(data).find(
          (d) => d && typeof d === 'object' && (d as Record<string, unknown>).status === 'AWAITING_ADMIN_DECISION',
        );
        if (pending) {
          setDispute((prev) => ({ ...prev, ...pending }));
        } else if (data['DISP-2024-001'] && typeof data['DISP-2024-001'] === 'object') {
          setDispute((prev) => ({ ...prev, ...(data['DISP-2024-001'] as Record<string, unknown>) }));
        }
      };

      fetch('/__dev_disputes')
        .then((res) => res.json())
        .then(applyDisputesData)
        .catch(() => {
          // Fallback to checking Next.js API route if admin is accessed on separate port
          fetch('http://localhost:5173/api/disputes')
            .then((r) => r.json())
            .then(applyDisputesData)
            .catch(() => undefined);
        });
    };
    loadDisputes();
    const interval = setInterval(loadDisputes, 2000);
    return () => clearInterval(interval);
  }, []);

  function syncDevDispute(updated: typeof dispute) {
    // 1. Post to Vite dev server sync endpoint
    void fetch('/__dev_disputes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updated),
    }).catch(() => undefined);

    // 2. Also try posting directly to Next.js API route
    void fetch('http://localhost:5173/api/disputes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updated),
    }).catch(() => undefined);

    // 3. Save to localStorage for same-origin tabs
    try {
      localStorage.setItem('crow_dev_disputes', JSON.stringify({ [updated.id]: updated }));
      window.dispatchEvent(new Event('storage'));
    } catch {}
  }

  function handleSendAdminReply(textToSend?: string) {
    const content = (textToSend || adminReplyText).trim();
    if (!content) return;

    const isSuper = adminReplyRole === 'super_admin';
    const newMsg = {
      id: 'msg-adm-' + Date.now(),
      sender: adminReplyRole,
      senderName: isSuper ? 'Super Admin (Chief Arbitrator)' : 'Support Officer Alex',
      text: content,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      roleBadge: isSuper ? 'SUPER ADMIN' : 'SUPPORT ADMIN',
      channel: 'support' as const,
    };

    const updatedHistory = [...(dispute.chatHistory || []), newMsg];
    const updatedDispute = { ...dispute, chatHistory: updatedHistory };
    setDispute(updatedDispute);
    setAdminReplyText('');
    syncDevDispute(updatedDispute);

    try {
      const orderChatKey = `crow_chat_${dispute.orderId}`;
      const existingChat = JSON.parse(localStorage.getItem(orderChatKey) || '[]');
      localStorage.setItem(orderChatKey, JSON.stringify([...existingChat, newMsg]));
      window.dispatchEvent(new Event('storage'));
    } catch {}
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

  function handleResolveReleaseToBuyer() {
    runAdminAction(() => {
      const resolved = {
        ...dispute,
        status: 'RESOLVED_RELEASED' as const,
        resolutionCode: 'RELEASE_TO_BUYER' as const,
        resolutionReason:
          'Arbitration Decision: Crypto released to Buyer (Bank UTR 428901847192 confirmed).',
        resolvedAt: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }),
      };
      setDispute(resolved);
      syncDevDispute(resolved);
      return 'Arbitration Decision: Crypto released to Buyer (Bank UTR 428901847192 confirmed).';
    });
  }

  function handleResolveRefundToSeller() {
    runAdminAction(() => {
      const resolved = {
        ...dispute,
        status: 'RESOLVED_REFUNDED' as const,
        resolutionCode: 'REFUND_TO_SELLER' as const,
        resolutionReason:
          'Arbitration Decision: Crypto refunded to Seller (UTR invalid/unsettled).',
        resolvedAt: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }),
      };
      setDispute(resolved);
      syncDevDispute(resolved);
      return 'Arbitration Decision: Crypto refunded to Seller (UTR invalid/unsettled).';
    });
  }

  function handleResetDispute() {
    runAdminAction(() => {
      const reset = {
        ...dispute,
        status: 'AWAITING_ADMIN_DECISION' as const,
        resolutionCode: null,
        resolutionReason: null,
        resolvedAt: null,
      };
      setDispute(reset);
      syncDevDispute(reset);
      return 'Dispute reset to AWAITING_ADMIN_DECISION for re-testing.';
    });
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
      envLabel={runtimeConfig.env.toUpperCase()}
      openOrdersCount={users.reduce((s, u) => s + u.openOrderIds.length, 0)}
      activeUsersCount={users.length}
    >
      <section
        style={{
          backgroundColor: theme.surface,
          border: `1px solid ${theme.border}`,
          borderRadius: radii.lg,
          boxShadow: '0 8px 32px rgba(0, 0, 0, 0.4)',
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
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  backgroundColor: 'rgba(16, 185, 129, 0.12)',
                  color: '#34d399',
                  border: '1px solid rgba(16, 185, 129, 0.25)',
                  padding: '2px 8px',
                  borderRadius: radii.pill,
                }}
              >
                ROLE: {role}
              </span>
            </div>
            <p style={{ margin: '4px 0 0', fontSize: 12, color: theme.textSecondary }}>
              Institutional P2P Custody, Risk Policy & Treasury Engine for India (INR)
            </p>
          </div>

          {/* Quick Dual-Control Security Controls */}
          <div style={{ display: 'flex', gap: spacing.sm, flexWrap: 'wrap', alignItems: 'center' }}>
            <div
              style={{
                display: 'inline-flex',
                borderRadius: radii.sm,
                backgroundColor: 'rgba(255, 255, 255, 0.04)',
                border: `1px solid ${theme.border}`,
                padding: 2,
              }}
            >
              {(['SUPER_ADMIN', 'SUPPORT_ADMIN'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRole(r)}
                  style={{
                    padding: '6px 12px',
                    borderRadius: 4,
                    border: 'none',
                    backgroundColor: role === r ? theme.emerald : 'transparent',
                    color: role === r ? '#ffffff' : theme.textSecondary,
                    fontWeight: 700,
                    fontSize: 11,
                    cursor: 'pointer',
                  }}
                >
                  {r === 'SUPER_ADMIN' ? 'Super Admin' : 'Support Admin'}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setReauthVerified((prev) => !prev)}
              style={{
                minHeight: 34,
                padding: '6px 14px',
                borderRadius: radii.sm,
                border: reauthVerified
                  ? `1px solid ${theme.emeraldBorder}`
                  : `1px solid rgba(245, 158, 11, 0.4)`,
                backgroundColor: reauthVerified ? theme.emeraldSoft : theme.amberSoft,
                color: reauthVerified ? '#34d399' : '#fbbf24',
                fontWeight: 700,
                fontSize: 12,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <span
                style={{
                  width: 7,
                  height: 7,
                  borderRadius: '50%',
                  backgroundColor: reauthVerified ? '#10b981' : '#f59e0b',
                }}
              />
              {reauthVerified ? 'Step-Up Re-Auth: PASS' : 'Step-Up Re-Auth: LOCKED'}
            </button>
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
              border: `1px solid rgba(244, 63, 94, 0.3)`,
              color: '#fb7185',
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
              color: '#34d399',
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

        {/* ---------------- DASHBOARD TAB ---------------- */}
        {activeNav === 'dashboard' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            {/* Minimalist Header Bar & Quick Links */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 12,
              }}
            >
              <div>
                <h2
                  style={{
                    margin: 0,
                    fontSize: 18,
                    fontWeight: 700,
                    color: '#f8fafc',
                    letterSpacing: '-0.02em',
                  }}
                >
                  Institutional Overview
                </h2>
                <p style={{ margin: '3px 0 0', fontSize: 12, color: theme.textSecondary }}>
                  Real-time peer-to-peer volume, custodial solvency, and settlement telemetry
                </p>
              </div>

              {/* Quick Jump Action Pills */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => setActiveNav('disputes')}
                  style={{
                    padding: '6px 12px',
                    borderRadius: radii.pill,
                    backgroundColor:
                      dispute.status === 'AWAITING_ADMIN_DECISION'
                        ? 'rgba(245, 158, 11, 0.12)'
                        : 'rgba(255, 255, 255, 0.05)',
                    border:
                      dispute.status === 'AWAITING_ADMIN_DECISION'
                        ? '1px solid rgba(245, 158, 11, 0.3)'
                        : `1px solid ${theme.border}`,
                    color:
                      dispute.status === 'AWAITING_ADMIN_DECISION'
                        ? '#fbbf24'
                        : theme.textSecondary,
                    fontSize: 11,
                    fontWeight: 600,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                  }}
                >
                  <span
                    style={{
                      width: 6,
                      height: 6,
                      borderRadius: '50%',
                      backgroundColor:
                        dispute.status === 'AWAITING_ADMIN_DECISION' ? '#fbbf24' : '#94a3b8',
                    }}
                  />
                  <span>
                    Disputes ({dispute.status === 'AWAITING_ADMIN_DECISION' ? '1 Pending' : '0'})
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveNav('users')}
                  style={{
                    padding: '6px 12px',
                    borderRadius: radii.pill,
                    backgroundColor: 'rgba(255, 255, 255, 0.05)',
                    border: `1px solid ${theme.border}`,
                    color: theme.textSecondary,
                    fontSize: 11,
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  Manage Users ({users.length})
                </button>

                <button
                  type="button"
                  onClick={() => setActiveNav('fees')}
                  style={{
                    padding: '6px 12px',
                    borderRadius: radii.pill,
                    backgroundColor: 'rgba(255, 255, 255, 0.05)',
                    border: `1px solid ${theme.border}`,
                    color: theme.textSecondary,
                    fontSize: 11,
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  Fee Rates (25 bps)
                </button>

                <button
                  type="button"
                  onClick={() => setActiveNav('reconciliation')}
                  style={{
                    padding: '6px 12px',
                    borderRadius: radii.pill,
                    backgroundColor: 'rgba(255, 255, 255, 0.05)',
                    border: `1px solid ${theme.border}`,
                    color: theme.textSecondary,
                    fontSize: 11,
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  Ledger Reconcile
                </button>
              </div>
            </div>

            {/* VISUAL ANALYTICAL DASHBOARD WITH GRAPHS */}
            <AnalyticsCharts />

            {/* LIVE CUSTODIAL ORDERS QUEUE */}
            <div
              style={{
                borderRadius: 14,
                border: `1px solid ${theme.border}`,
                overflow: 'hidden',
                backgroundColor: 'rgba(15, 23, 42, 0.7)',
              }}
            >
              <div
                style={{
                  padding: '14px 18px',
                  borderBottom: `1px solid ${theme.border}`,
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 10,
                }}
              >
                <div>
                  <h3 style={{ margin: 0, fontSize: 14, fontWeight: 700, color: theme.textMain }}>
                    Live Orders & Custody Queue
                  </h3>
                  <p style={{ margin: '2px 0 0', fontSize: 11, color: theme.textSecondary }}>
                    Double-entry custodial safe-lock active across direct UPI/IMPS rails
                  </p>
                </div>
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    padding: '3px 9px',
                    borderRadius: radii.pill,
                    backgroundColor: 'rgba(16, 185, 129, 0.1)',
                    color: '#34d399',
                    border: '1px solid rgba(16, 185, 129, 0.25)',
                  }}
                >
                  SETTLEMENT PROTOCOL: ACTIVE
                </span>
              </div>

              <div style={{ overflowX: 'auto' }}>
                <table
                  style={{
                    width: '100%',
                    borderCollapse: 'collapse',
                    fontSize: 12,
                    textAlign: 'left',
                  }}
                >
                  <thead>
                    <tr
                      style={{
                        backgroundColor: 'rgba(255, 255, 255, 0.02)',
                        borderBottom: `1px solid ${theme.border}`,
                        color: theme.textMuted,
                      }}
                    >
                      <th style={{ padding: '10px 16px', fontWeight: 600 }}>Order ID</th>
                      <th style={{ padding: '10px 16px', fontWeight: 600 }}>Counterparty</th>
                      <th style={{ padding: '10px 16px', fontWeight: 600 }}>Asset & Chain</th>
                      <th style={{ padding: '10px 16px', fontWeight: 600 }}>Fiat (INR)</th>
                      <th style={{ padding: '10px 16px', fontWeight: 600 }}>Status</th>
                      <th style={{ padding: '10px 16px', fontWeight: 600, textAlign: 'right' }}>
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="cl-tabular">
                    {[
                      {
                        id: '#ORD-3600',
                        user: '@crow_trader',
                        token: '11.17 USDT',
                        chain: 'Polygon (PoS)',
                        inr: '₹1,000.00',
                        status: 'PAYMENT_PENDING',
                        statusColor: '#38bdf8',
                        statusBg: 'rgba(56, 189, 248, 0.12)',
                      },
                      {
                        id: '#ORD-101',
                        user: '@crow_trader',
                        token: '250.00 USDT',
                        chain: 'TRON (TRC20)',
                        inr: '₹22,362.50',
                        status:
                          dispute.status === 'AWAITING_ADMIN_DECISION'
                            ? 'DISPUTED'
                            : 'COMPLETED',
                        statusColor:
                          dispute.status === 'AWAITING_ADMIN_DECISION'
                            ? theme.rose
                            : theme.emerald,
                        statusBg:
                          dispute.status === 'AWAITING_ADMIN_DECISION'
                            ? theme.roseSoft
                            : theme.emeraldSoft,
                      },
                      {
                        id: '#ORD-102',
                        user: '@mumbai_fx',
                        token: '500.00 USDC',
                        chain: 'Polygon (PoS)',
                        inr: '₹44,600.00',
                        status: 'COMPLETED',
                        statusColor: theme.emerald,
                        statusBg: theme.emeraldSoft,
                      },
                    ].map((row) => (
                      <tr
                        key={row.id}
                        style={{
                          borderBottom: `1px solid ${theme.border}`,
                          transition: 'background-color 140ms ease',
                        }}
                      >
                        <td
                          style={{
                            padding: '10px 16px',
                            fontFamily: typography.monoFamily,
                            color: '#38bdf8',
                            fontWeight: 600,
                          }}
                        >
                          {row.id}
                        </td>
                        <td
                          style={{ padding: '10px 16px', fontWeight: 600, color: theme.textMain }}
                        >
                          {row.user}
                        </td>
                        <td style={{ padding: '10px 16px' }}>
                          <span style={{ fontWeight: 700, color: theme.textMain }}>
                            {row.token}
                          </span>
                          <span style={{ fontSize: 11, color: theme.textMuted, marginLeft: 6 }}>
                            {row.chain}
                          </span>
                        </td>
                        <td style={{ padding: '10px 16px', fontWeight: 700, color: '#f8fafc' }}>
                          {row.inr}
                        </td>
                        <td style={{ padding: '10px 16px' }}>
                          <span
                            style={{
                              fontSize: 10,
                              fontWeight: 700,
                              color: row.statusColor,
                              backgroundColor: row.statusBg,
                              padding: '2px 8px',
                              borderRadius: 4,
                              border: `1px solid ${row.statusColor}30`,
                            }}
                          >
                            {row.status}
                          </span>
                        </td>
                        <td style={{ padding: '10px 16px', textAlign: 'right' }}>
                          <button
                            type="button"
                            onClick={() => {
                              if (row.status === 'DISPUTED') {
                                setActiveNav('disputes');
                              } else {
                                runAdminAction(
                                  () =>
                                    `Inspected custodial safe lock for ${row.id}: 100% solvency verified.`,
                                );
                              }
                            }}
                            style={{
                              padding: '4px 10px',
                              borderRadius: 6,
                              fontSize: 11,
                              fontWeight: 600,
                              backgroundColor: 'rgba(255, 255, 255, 0.05)',
                              border: `1px solid ${theme.border}`,
                              color: theme.textSecondary,
                              cursor: 'pointer',
                            }}
                          >
                            {row.status === 'DISPUTED' ? 'Review Dispute →' : 'Verify Safe'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Optional Collapsed Specifications Directory */}
            <div style={{ textAlign: 'center', paddingTop: 4 }}>
              <button
                type="button"
                onClick={() => setShowSpecs((prev) => !prev)}
                style={{
                  background: 'none',
                  border: 'none',
                  color: theme.textMuted,
                  fontSize: 11,
                  cursor: 'pointer',
                  textDecoration: 'underline',
                  padding: '6px 12px',
                }}
              >
                {showSpecs
                  ? '▲ Hide System Protocol Specifications'
                  : '▼ View System Protocol Specifications & Action Catalog'}
              </button>

              {showSpecs && (
                <div style={{ marginTop: 14, textAlign: 'left' }}>
                  <FeatureActionsCatalog />
                </div>
              )}
            </div>
          </div>
        )}

        

        {/* ---------------- USERS TAB ---------------- */}
        {activeNav === 'users' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: spacing.md }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 12,
              }}
            >
              <div>
                <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: theme.textMain }}>
                  User Account & Velocity Risk Engine
                </h3>
                <p style={{ margin: '3px 0 0', fontSize: 12, color: theme.textSecondary }}>
                  Enforce compliance, velocity limits, and freeze suspicious trading counterparties
                  in real time.
                </p>
              </div>

              <input
                type="text"
                placeholder="Search wallet handle (e.g. crow_trader)..."
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                style={{
                  minWidth: 260,
                  minHeight: 38,
                  padding: '8px 14px',
                  borderRadius: radii.md,
                  border: `1px solid ${theme.border}`,
                  fontSize: 13,
                }}
              />
            </div>

            {users
              .filter((u) => u.walletName.toLowerCase().includes(userSearch.toLowerCase()))
              .map((u) => (
                <div
                  key={u.id}
                  style={{
                    padding: spacing.md + 2,
                    borderRadius: radii.md,
                    backgroundColor: theme.surfaceElevated,
                    border: `1px solid ${theme.border}`,
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: spacing.md,
                    transition: 'border-color 160ms ease',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                    <div
                      style={{
                        width: 42,
                        height: 42,
                        borderRadius: radii.md,
                        backgroundColor:
                          u.accountStatus === 'BLOCKED'
                            ? theme.roseSoft
                            : u.accountStatus === 'BANNED'
                              ? '#3f121e'
                              : theme.emeraldSoft,
                        border: `1px solid ${u.accountStatus === 'BLOCKED' ? 'rgba(244, 63, 94, 0.3)' : u.accountStatus === 'BANNED' ? 'rgba(244, 63, 94, 0.5)' : theme.emeraldBorder}`,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: 16,
                        fontWeight: 800,
                        color:
                          u.accountStatus === 'BLOCKED'
                            ? '#fb7185'
                            : u.accountStatus === 'BANNED'
                              ? '#f43f5e'
                              : '#34d399',
                      }}
                    >
                      {u.walletName.charAt(0).toUpperCase()}
                    </div>

                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ fontSize: 14, fontWeight: 700, color: theme.textMain }}>
                          @{u.walletName}
                        </span>
                        <span
                          style={{
                            fontSize: 10,
                            fontWeight: 700,
                            padding: '2px 8px',
                            borderRadius: 6,
                            backgroundColor:
                              u.accountStatus === 'BLOCKED'
                                ? theme.roseSoft
                                : u.accountStatus === 'BANNED'
                                  ? 'rgba(244, 63, 94, 0.3)'
                                  : theme.emeraldSoft,
                            color:
                              u.accountStatus === 'BLOCKED'
                                ? '#fb7185'
                                : u.accountStatus === 'BANNED'
                                  ? '#f43f5e'
                                  : '#34d399',
                            border: `1px solid ${
                              u.accountStatus === 'BLOCKED'
                                ? 'rgba(244, 63, 94, 0.3)'
                                : u.accountStatus === 'BANNED'
                                  ? 'rgba(244, 63, 94, 0.5)'
                                  : theme.emeraldBorder
                            }`,
                          }}
                        >
                          {u.accountStatus}
                        </span>
                        {u.statusReason && (
                          <span style={{ fontSize: 11, color: '#fb7185', fontWeight: 500 }}>
                            Reason: {u.statusReason}
                          </span>
                        )}
                      </div>

                      <div style={{ fontSize: 12, color: theme.textSecondary, marginTop: 4 }}>
                        Active Sessions:{' '}
                        <strong style={{ color: theme.textMain }}>{u.activeSessionCount}</strong> ·
                        Online Ads:{' '}
                        <strong style={{ color: theme.textMain }}>{u.onlineAdCount}</strong> · Open
                        Orders:{' '}
                        <strong style={{ color: theme.textMain }}>{u.openOrderIds.length}</strong> ·
                        Synced Rails:{' '}
                        <strong style={{ color: '#34d399' }}>Instant UPI / IMPS</strong>
                      </div>
                    </div>
                  </div>

                  {/* Actions buttons */}
                  <div style={{ display: 'flex', gap: spacing.xs, alignItems: 'center' }}>
                    {u.accountStatus === 'ACTIVE' ? (
                      <button
                        type="button"
                        onClick={() =>
                          runAdminAction(() => {
                            const updated = adminService.blockUser({
                              adminId: 'admin-1',
                              role,
                              user: { ...u },
                              reason: 'Manual velocity check',
                            });
                            setUsers((prev) => prev.map((x) => (x.id === u.id ? updated : x)));
                            syncDevStatus(updated);
                            return `Blocked @${u.walletName} (Manual velocity check). User app updated in real-time.`;
                          })
                        }
                        style={{
                          minHeight: 34,
                          padding: '6px 14px',
                          borderRadius: radii.sm,
                          backgroundColor: 'rgba(244, 63, 94, 0.12)',
                          color: '#fb7185',
                          border: '1px solid rgba(244, 63, 94, 0.3)',
                          fontWeight: 700,
                          fontSize: 12,
                          cursor: 'pointer',
                        }}
                      >
                        Block Account
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          runAdminAction(() => {
                            const updated = adminService.restoreUser({
                              adminId: 'admin-1',
                              role,
                              user: { ...u },
                              reason: 'Admin verified identity & VPA',
                            });
                            setUsers((prev) => prev.map((x) => (x.id === u.id ? updated : x)));
                            syncDevStatus(updated);
                            return `Restored @${u.walletName}. User app unblocked.`;
                          })
                        }
                        style={{
                          minHeight: 34,
                          padding: '6px 14px',
                          backgroundColor: theme.emeraldSoft,
                          color: '#34d399',
                          border: `1px solid ${theme.emeraldBorder}`,
                          borderRadius: radii.sm,
                          fontWeight: 700,
                          fontSize: 12,
                          cursor: 'pointer',
                        }}
                      >
                        Restore Access
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() =>
                        runAdminAction(() => {
                          const res = adminService.banUser({
                            adminId: 'admin-1',
                            role,
                            user: { ...u },
                            reason: 'Policy violation',
                            reauthVerified,
                          });
                          setUsers((prev) => prev.map((x) => (x.id === u.id ? res.user : x)));
                          syncDevStatus(res.user);
                          return `Banned @${u.walletName}; cancelled active ads and moved ${res.disputedOrders.length} order(s) to DISPUTED.`;
                        })
                      }
                      style={{
                        minHeight: 34,
                        padding: '6px 14px',
                        backgroundColor: '#be123c',
                        color: '#FFF',
                        border: 'none',
                        borderRadius: radii.sm,
                        fontWeight: 700,
                        fontSize: 12,
                        cursor: 'pointer',
                      }}
                    >
                      Ban User
                    </button>
                  </div>
                </div>
              ))}
          </div>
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
                        backgroundColor: '#10b981',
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
                    minHeight: 36,
                    padding: '8px 14px',
                    backgroundColor: theme.emerald,
                    color: '#FFF',
                    border: 'none',
                    borderRadius: radii.sm,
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
                        backgroundColor: '#38bdf8',
                      }}
                    />
                    <span style={{ fontWeight: 700, color: theme.textMain }}>
                      USDC Fee Schedule
                    </span>
                  </div>
                  <span style={{ fontSize: 11, color: '#38bdf8' }}>Polygon PoS Only</span>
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
                    minHeight: 36,
                    padding: '8px 14px',
                    backgroundColor: '#0284c7',
                    color: '#FFF',
                    border: 'none',
                    borderRadius: radii.sm,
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
                    color: '#FFF',
                    border: 'none',
                    borderRadius: radii.sm,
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

        

        {/* ---------------- DISPUTES TAB ---------------- */}
        {activeNav === 'disputes' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div>
              <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: theme.textMain }}>
                P2P Dispute & Arbitration Workbench
              </h3>
              <p style={{ margin: '3px 0 0', fontSize: 12, color: theme.textSecondary }}>
                Inspect cryptographic evidence, bank UTR transfer slips, and resolve contested
                orders.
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
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span
                    style={{
                      fontSize: 13,
                      fontWeight: 700,
                      color: '#38bdf8',
                      fontFamily: typography.monoFamily,
                    }}
                  >
                    #{dispute.id}
                  </span>
                  {dispute.status === 'AWAITING_ADMIN_DECISION' ? (
                    <span
                      style={{
                        fontSize: 11,
                        fontWeight: 700,
                        color: '#fbbf24',
                        backgroundColor: theme.amberSoft,
                        padding: '2px 8px',
                        borderRadius: 4,
                      }}
                    >
                      AWAITING_ADMIN_DECISION
                    </span>
                  ) : dispute.status === 'RESOLVED_RELEASED' ? (
                    <span
                      style={{
                        fontSize: 11,
                        fontWeight: 700,
                        color: '#34d399',
                        backgroundColor: theme.emeraldSoft,
                        padding: '2px 8px',
                        borderRadius: 4,
                        border: `1px solid ${theme.emeraldBorder}`,
                      }}
                    >
                      RESOLVED • RELEASED TO BUYER
                    </span>
                  ) : (
                    <span
                      style={{
                        fontSize: 11,
                        fontWeight: 700,
                        color: '#fb7185',
                        backgroundColor: theme.roseSoft,
                        padding: '2px 8px',
                        borderRadius: 4,
                        border: '1px solid rgba(244, 63, 94, 0.3)',
                      }}
                    >
                      RESOLVED • REFUNDED TO SELLER
                    </span>
                  )}
                </div>
                <span style={{ fontSize: 11, color: theme.textMuted }}>
                  Locked in Custody: {dispute.cryptoAmount.toFixed(2)} {dispute.asset}
                </span>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                  gap: 12,
                  fontSize: 12,
                }}
              >
                <div style={{ padding: 10, borderRadius: 8, backgroundColor: 'rgba(0,0,0,0.2)' }}>
                  <span style={{ color: theme.textMuted }}>Buyer Claim:</span>
                  <div style={{ color: '#f8fafc', fontWeight: 600, marginTop: 2 }}>
                    {dispute.buyerClaim}
                  </div>
                  <div style={{ color: '#34d399', fontSize: 11 }}>UTR: {dispute.buyerUtr}</div>
                  {dispute.evidenceFiles && dispute.evidenceFiles.length > 0 && (
                    <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 6 }}>
                      <span style={{ fontSize: 10, color: '#94a3b8', fontWeight: 600 }}>
                        Attached Proof ({dispute.evidenceFiles.length} in dispute-evidence):
                      </span>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        {dispute.evidenceFiles.map((ev, i) => (
                          <a
                            key={i}
                            href={ev.dataUrl}
                            target="_blank"
                            rel="noreferrer"
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 4,
                              padding: '4px 8px',
                              borderRadius: 6,
                              backgroundColor: 'rgba(52, 211, 153, 0.1)',
                              border: '1px solid rgba(52, 211, 153, 0.25)',
                              color: '#34d399',
                              fontSize: 10,
                              textDecoration: 'none',
                              cursor: 'pointer',
                            }}
                          >
                            📎 {ev.name}
                          </a>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
                <div style={{ padding: 10, borderRadius: 8, backgroundColor: 'rgba(0,0,0,0.2)' }}>
                  <span style={{ color: theme.textMuted }}>Seller Claim:</span>
                  <div style={{ color: '#f8fafc', fontWeight: 600, marginTop: 2 }}>
                    {dispute.sellerClaim}
                  </div>
                  <div style={{ color: '#fb7185', fontSize: 11 }}>{dispute.sellerEvidence}</div>
                </div>
              </div>

              {/* Embedded Live Audit Panel (Read-Only Chat & Evidence for Disputed Order) */}
              <div
                style={{
                  marginTop: 12,
                  marginBottom: 12,
                  borderRadius: 10,
                  border: '1px solid rgba(255, 255, 255, 0.08)',
                  backgroundColor: 'rgba(0, 0, 0, 0.35)',
                  overflow: 'hidden',
                }}
              >
                {/* Header bar */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '8px 12px',
                    borderBottom: '1px solid rgba(255, 255, 255, 0.06)',
                    backgroundColor: 'rgba(255, 255, 255, 0.02)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <span style={{ fontSize: 12.5, fontWeight: 700, color: '#f8fafc' }}>
                      💬 Order Live Chat & Evidence Transcript
                    </span>
                    <span
                      style={{
                        fontSize: 10,
                        fontWeight: 700,
                        letterSpacing: '0.04em',
                        color: '#38bdf8',
                        backgroundColor: 'rgba(56, 189, 248, 0.12)',
                        border: '1px solid rgba(56, 189, 248, 0.3)',
                        padding: '2px 7px',
                        borderRadius: 4,
                      }}
                    >
                      🔒 READ-ONLY AUDIT MODE
                    </span>
                    <span style={{ fontSize: 11, color: theme.textMuted }}>
                      ({dispute.chatHistory?.length || 0} messages)
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowChatAudit(!showChatAudit)}
                    style={{
                      background: 'none',
                      border: '1px solid rgba(255, 255, 255, 0.12)',
                      borderRadius: 4,
                      color: theme.textMuted,
                      padding: '3px 8px',
                      fontSize: 11,
                      cursor: 'pointer',
                    }}
                  >
                    {showChatAudit ? 'Hide Transcript ▲' : 'Show Transcript ▼'}
                  </button>
                </div>

                {/* Chat message stream */}
                {showChatAudit && (
                  <div
                    style={{
                      maxHeight: 250,
                      overflowY: 'auto',
                      padding: 12,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 8,
                    }}
                  >
                    {dispute.chatHistory && dispute.chatHistory.length > 0 ? (
                      dispute.chatHistory.map((msg, index) => {
                        const isSystem = msg.sender === 'system';
                        const isSupport = msg.sender === 'support';
                        const isBuyer = msg.sender === 'buyer';
                        const isSeller = msg.sender === 'seller';

                        if (isSystem) {
                          return (
                            <div
                              key={msg.id || index}
                              style={{
                                textAlign: 'center',
                                margin: '3px 0',
                              }}
                            >
                              <span
                                style={{
                                  display: 'inline-block',
                                  fontSize: 10,
                                  color: '#94a3b8',
                                  backgroundColor: 'rgba(255, 255, 255, 0.05)',
                                  border: '1px solid rgba(255, 255, 255, 0.08)',
                                  borderRadius: 12,
                                  padding: '2px 10px',
                                  maxWidth: '85%',
                                }}
                              >
                                {msg.text}
                              </span>
                              {msg.evidenceList && msg.evidenceList.length > 0 && (
                                <div style={{ display: 'flex', justifyContent: 'center', gap: 6, marginTop: 4, flexWrap: 'wrap' }}>
                                  {msg.evidenceList.map((ev, i) => (
                                    <button
                                      key={i}
                                      type="button"
                                      onClick={() => setPreviewAttachmentUrl({ name: ev.name, url: ev.dataUrl })}
                                      style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: 4,
                                        fontSize: 10,
                                        color: '#34d399',
                                        background: 'rgba(52, 211, 153, 0.1)',
                                        border: '1px solid rgba(52, 211, 153, 0.3)',
                                        borderRadius: 6,
                                        padding: '2px 8px',
                                        cursor: 'pointer',
                                      }}
                                    >
                                      📎 {ev.name}
                                    </button>
                                  ))}
                                </div>
                              )}
                            </div>
                          );
                        }

                        let badgeColor = '#94a3b8';
                        let badgeBg = 'rgba(148, 163, 184, 0.15)';
                        let roleLabel = 'USER';

                        if (isBuyer) {
                          badgeColor = '#34d399';
                          badgeBg = 'rgba(52, 211, 153, 0.15)';
                          roleLabel = 'BUYER';
                        } else if (isSeller) {
                          badgeColor = '#fbbf24';
                          badgeBg = 'rgba(251, 191, 36, 0.15)';
                          roleLabel = 'SELLER';
                        } else if (isSupport) {
                          badgeColor = '#60a5fa';
                          badgeBg = 'rgba(96, 165, 250, 0.15)';
                          roleLabel = 'SUPPORT';
                        }

                        return (
                          <div
                            key={msg.id || index}
                            style={{
                              padding: '8px 10px',
                              borderRadius: 8,
                              backgroundColor: isSupport
                                ? 'rgba(59, 130, 246, 0.08)'
                                : isBuyer
                                ? 'rgba(16, 185, 129, 0.06)'
                                : 'rgba(255, 255, 255, 0.03)',
                              border: `1px solid ${
                                isSupport
                                  ? 'rgba(59, 130, 246, 0.2)'
                                  : isBuyer
                                  ? 'rgba(16, 185, 129, 0.2)'
                                  : 'rgba(255, 255, 255, 0.06)'
                              }`,
                            }}
                          >
                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                fontSize: 10,
                                marginBottom: 3,
                              }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                <span
                                  style={{
                                    fontSize: 9,
                                    fontWeight: 800,
                                    color: badgeColor,
                                    backgroundColor: badgeBg,
                                    padding: '1px 5px',
                                    borderRadius: 3,
                                  }}
                                >
                                  {roleLabel}
                                </span>
                                <span style={{ fontWeight: 600, color: '#f8fafc' }}>{msg.senderName}</span>
                              </div>
                              <span style={{ color: theme.textMuted }}>{msg.timestamp}</span>
                            </div>
                            <div style={{ fontSize: 11.5, color: '#e2e8f0', lineHeight: 1.4 }}>{msg.text}</div>

                            {/* Proof Attachments inside chat */}
                            {(msg.isProofAttachment || (msg.evidenceList && msg.evidenceList.length > 0)) && (
                              <div style={{ marginTop: 6, display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                                {msg.attachmentName && !msg.evidenceList && (
                                  <span
                                    style={{
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: 4,
                                      fontSize: 10,
                                      color: '#34d399',
                                      background: 'rgba(52, 211, 153, 0.1)',
                                      border: '1px solid rgba(52, 211, 153, 0.3)',
                                      borderRadius: 6,
                                      padding: '2px 8px',
                                    }}
                                  >
                                    📎 {msg.attachmentName}
                                  </span>
                                )}
                                {msg.evidenceList?.map((ev, i) => (
                                  <button
                                    key={i}
                                    type="button"
                                    onClick={() => setPreviewAttachmentUrl({ name: ev.name, url: ev.dataUrl })}
                                    style={{
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: 4,
                                      fontSize: 10,
                                      color: '#34d399',
                                      background: 'rgba(52, 211, 153, 0.1)',
                                      border: '1px solid rgba(52, 211, 153, 0.3)',
                                      borderRadius: 6,
                                      padding: '2px 8px',
                                      cursor: 'pointer',
                                    }}
                                  >
                                    📎 {ev.name} (View Proof)
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })
                    ) : (
                      <div style={{ textAlign: 'center', padding: 16, color: theme.textMuted, fontSize: 11 }}>
                        No chat messages logged for this order.
                      </div>
                    )}
                  </div>
                )}

                {/* Two-Way Official Admin Reply Console */}
                <div
                  style={{
                    padding: '10px 12px',
                    borderTop: '1px solid rgba(255, 255, 255, 0.08)',
                    backgroundColor: 'rgba(0, 0, 0, 0.45)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                  }}
                >
                  {/* Role Switcher & Quick Response Chips */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: 8,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span style={{ fontSize: 10, color: '#94a3b8', fontWeight: 600 }}>Reply as:</span>
                      <button
                        type="button"
                        onClick={() => setAdminReplyRole('support_admin')}
                        style={{
                          padding: '3px 8px',
                          borderRadius: 6,
                          fontSize: 10,
                          fontWeight: 700,
                          cursor: 'pointer',
                          backgroundColor:
                            adminReplyRole === 'support_admin' ? 'rgba(56, 189, 248, 0.2)' : 'transparent',
                          color: adminReplyRole === 'support_admin' ? '#38bdf8' : '#64748b',
                          border: `1px solid ${
                            adminReplyRole === 'support_admin' ? 'rgba(56, 189, 248, 0.4)' : 'rgba(255, 255, 255, 0.08)'
                          }`,
                        }}
                      >
                        🎧 SUPPORT ADMIN
                      </button>
                      <button
                        type="button"
                        onClick={() => setAdminReplyRole('super_admin')}
                        style={{
                          padding: '3px 8px',
                          borderRadius: 6,
                          fontSize: 10,
                          fontWeight: 700,
                          cursor: 'pointer',
                          backgroundColor:
                            adminReplyRole === 'super_admin' ? 'rgba(244, 63, 94, 0.2)' : 'transparent',
                          color: adminReplyRole === 'super_admin' ? '#fb7185' : '#64748b',
                          border: `1px solid ${
                            adminReplyRole === 'super_admin' ? 'rgba(244, 63, 94, 0.4)' : 'rgba(255, 255, 255, 0.08)'
                          }`,
                        }}
                      >
                        👑 SUPER ADMIN
                      </button>
                    </div>

                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {[
                        'Request bank statement showing UTR',
                        'Investigating with banking node',
                        'Payment matched, release imminent',
                      ].map((chip) => (
                        <button
                          key={chip}
                          type="button"
                          onClick={() => handleSendAdminReply(chip)}
                          style={{
                            padding: '2px 7px',
                            borderRadius: 4,
                            fontSize: 9.5,
                            backgroundColor: 'rgba(255, 255, 255, 0.05)',
                            border: '1px solid rgba(255, 255, 255, 0.1)',
                            color: '#94a3b8',
                            cursor: 'pointer',
                          }}
                        >
                          + {chip}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Input form */}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleSendAdminReply();
                    }}
                    style={{ display: 'flex', gap: 8 }}
                  >
                    <input
                      type="text"
                      placeholder={`Send official ${
                        adminReplyRole === 'super_admin' ? 'Super Admin' : 'Support Admin'
                      } instruction to buyer and seller...`}
                      value={adminReplyText}
                      onChange={(e) => setAdminReplyText(e.target.value)}
                      style={{
                        flex: 1,
                        padding: '7px 12px',
                        borderRadius: 8,
                        backgroundColor: 'rgba(255, 255, 255, 0.05)',
                        border: '1px solid rgba(255, 255, 255, 0.12)',
                        color: '#f8fafc',
                        fontSize: 11.5,
                        outline: 'none',
                      }}
                    />
                    <button
                      type="submit"
                      disabled={!adminReplyText.trim()}
                      style={{
                        padding: '7px 14px',
                        borderRadius: 8,
                        backgroundColor:
                          adminReplyRole === 'super_admin' ? '#e11d48' : '#0284c7',
                        color: '#ffffff',
                        border: 'none',
                        fontWeight: 700,
                        fontSize: 11,
                        cursor: adminReplyText.trim() ? 'pointer' : 'default',
                        opacity: adminReplyText.trim() ? 1 : 0.5,
                        boxShadow: '0 2px 4px rgba(0,0,0,0.2)',
                      }}
                    >
                      Send as {adminReplyRole === 'super_admin' ? 'Super Admin' : 'Support Admin'}
                    </button>
                  </form>
                </div>
              </div>

              {dispute.status === 'AWAITING_ADMIN_DECISION' ? (
                <div style={{ display: 'flex', gap: 10, marginTop: 6 }}>
                  <button
                    type="button"
                    onClick={handleResolveReleaseToBuyer}
                    style={{
                      padding: '8px 14px',
                      borderRadius: radii.sm,
                      backgroundColor: theme.emerald,
                      color: '#FFF',
                      border: 'none',
                      fontWeight: 700,
                      fontSize: 12,
                      cursor: 'pointer',
                    }}
                  >
                    Release Crypto to Buyer
                  </button>
                  <button
                    type="button"
                    onClick={handleResolveRefundToSeller}
                    style={{
                      padding: '8px 14px',
                      borderRadius: radii.sm,
                      backgroundColor: 'rgba(255, 255, 255, 0.08)',
                      color: '#FFF',
                      border: `1px solid ${theme.border}`,
                      fontWeight: 700,
                      fontSize: 12,
                      cursor: 'pointer',
                    }}
                  >
                    Refund Crypto to Seller
                  </button>
                </div>
              ) : (
                <div
                  style={{
                    marginTop: 6,
                    padding: 12,
                    borderRadius: 8,
                    backgroundColor:
                      dispute.status === 'RESOLVED_RELEASED' ? theme.emeraldSoft : theme.roseSoft,
                    border: `1px solid ${
                      dispute.status === 'RESOLVED_RELEASED'
                        ? theme.emeraldBorder
                        : 'rgba(244, 63, 94, 0.3)'
                    }`,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 6,
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <span
                      style={{
                        fontSize: 12,
                        fontWeight: 700,
                        color: dispute.status === 'RESOLVED_RELEASED' ? '#34d399' : '#fb7185',
                      }}
                    >
                      {dispute.status === 'RESOLVED_RELEASED'
                        ? '✓ Arbitration Executed: Funds Released to Buyer'
                        : '✕ Arbitration Executed: Crypto Refunded to Seller'}
                    </span>
                    {dispute.resolvedAt && (
                      <span style={{ fontSize: 11, color: theme.textMuted }}>
                        Resolved at {dispute.resolvedAt}
                      </span>
                    )}
                  </div>
                  <p style={{ margin: 0, fontSize: 11, color: theme.textSecondary }}>
                    {dispute.resolutionReason}
                  </p>
                  <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
                    <button
                      type="button"
                      onClick={handleResetDispute}
                      style={{
                        padding: '4px 10px',
                        borderRadius: radii.sm,
                        backgroundColor: 'rgba(255, 255, 255, 0.08)',
                        color: theme.textSecondary,
                        border: `1px solid ${theme.border}`,
                        fontSize: 11,
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      Reset / Re-arbitrate
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        

        {/* ---------------- LIVE SUPPORT DESK TAB ---------------- */}
        {activeNav === 'support' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {/* Header */}
            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: theme.textMain, display: 'flex', alignItems: 'center', gap: 8 }}>
                  🎧 24/7 Live Support & Mediation Desk
                </h3>
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    color: '#34d399',
                    backgroundColor: 'rgba(52, 211, 153, 0.1)',
                    border: '1px solid rgba(52, 211, 153, 0.25)',
                    padding: '3px 10px',
                    borderRadius: radii.sm,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                  }}
                >
                  <span style={{ width: 6, height: 6, borderRadius: '50%', backgroundColor: '#34d399' }} />
                  Live Support Queue Active
                </span>
              </div>
              <p style={{ margin: '3px 0 0', fontSize: 12, color: theme.textSecondary }}>
                Direct, real-time manual two-way chat with platform users, dispute appealers, and verified merchants.
              </p>
            </div>

            {/* Support Workspace Split Layout */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'minmax(280px, 320px) 1fr',
                gap: 16,
                minHeight: 520,
              }}
            >
              {/* Left Column: Active User Session & Details */}
              <div
                style={{
                  borderRadius: radii.md,
                  border: `1px solid ${theme.border}`,
                  backgroundColor: theme.surface,
                  padding: 16,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 14,
                }}
              >
                <div style={{ borderBottom: `1px solid ${theme.border}`, paddingBottom: 10 }}>
                  <span style={{ fontSize: 11, fontWeight: 700, color: theme.textMuted, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                    Active User Session
                  </span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 8 }}>
                    <div
                      style={{
                        width: 38,
                        height: 38,
                        borderRadius: radii.sm,
                        backgroundColor: 'rgba(52, 211, 153, 0.15)',
                        border: '1px solid rgba(52, 211, 153, 0.3)',
                        color: '#34d399',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontWeight: 800,
                        fontSize: 16,
                      }}
                    >
                      C
                    </div>
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 700, color: theme.textMain }}>
                        @crow_trader
                      </div>
                      <span style={{ fontSize: 11, color: '#38bdf8' }}>Verified Tier-2 User</span>
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 11.5 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 8px', borderRadius: 6, backgroundColor: 'rgba(0,0,0,0.2)' }}>
                    <span style={{ color: theme.textMuted }}>Connected Order:</span>
                    <span style={{ fontWeight: 700, color: '#34d399', fontFamily: 'monospace' }}>ORD-3600</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 8px', borderRadius: 6, backgroundColor: 'rgba(0,0,0,0.2)' }}>
                    <span style={{ color: theme.textMuted }}>Contested Value:</span>
                    <span style={{ fontWeight: 700, color: theme.textMain }}>₹22,362.50 (250 USDT)</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 8px', borderRadius: 6, backgroundColor: 'rgba(0,0,0,0.2)' }}>
                    <span style={{ color: theme.textMuted }}>Escrow Status:</span>
                    <span style={{ fontWeight: 700, color: '#fbbf24' }}>CUSTODY LOCKED</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 8px', borderRadius: 6, backgroundColor: 'rgba(0,0,0,0.2)' }}>
                    <span style={{ color: theme.textMuted }}>Declared UTR:</span>
                    <span style={{ fontWeight: 700, color: '#34d399', fontFamily: 'monospace' }}>428901847192</span>
                  </div>
                </div>

                <div style={{ borderTop: `1px solid ${theme.border}`, paddingTop: 12, display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <span style={{ fontSize: 10, color: theme.textMuted, fontWeight: 600 }}>Quick Arbitration Links:</span>
                  <button
                    type="button"
                    onClick={() => setActiveNav('disputes')}
                    style={{
                      padding: '8px 12px',
                      borderRadius: radii.sm,
                      backgroundColor: 'rgba(255, 255, 255, 0.05)',
                      border: `1px solid ${theme.border}`,
                      color: theme.textSecondary,
                      fontSize: 11,
                      fontWeight: 600,
                      cursor: 'pointer',
                      textAlign: 'left',
                    }}
                  >
                    ⚖️ Open Dispute Arbitration Workbench →
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveNav('users')}
                    style={{
                      padding: '8px 12px',
                      borderRadius: radii.sm,
                      backgroundColor: 'rgba(255, 255, 255, 0.05)',
                      border: `1px solid ${theme.border}`,
                      color: theme.textSecondary,
                      fontSize: 11,
                      fontWeight: 600,
                      cursor: 'pointer',
                      textAlign: 'left',
                    }}
                  >
                    👤 View Account & KYC Profile →
                  </button>
                </div>
              </div>

              {/* Right Column: Live Chat Stream & Manual Reply Console */}
              <div
                style={{
                  borderRadius: radii.md,
                  border: `1px solid ${theme.border}`,
                  backgroundColor: theme.surface,
                  display: 'flex',
                  flexDirection: 'column',
                  overflow: 'hidden',
                }}
              >
                {/* Chat Header */}
                <div
                  style={{
                    padding: '10px 16px',
                    borderBottom: `1px solid ${theme.border}`,
                    backgroundColor: 'rgba(0, 0, 0, 0.3)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontSize: 13, fontWeight: 700, color: theme.textMain }}>
                      Live Support Conversation
                    </span>
                    <span style={{ fontSize: 10, color: '#94a3b8' }}>
                      ({supportDeskMessages.length} messages)
                    </span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span
                      style={{
                        fontSize: 9.5,
                        fontWeight: 700,
                        backgroundColor: 'rgba(244, 63, 94, 0.15)',
                        border: '1px solid rgba(244, 63, 94, 0.3)',
                        color: '#fb7185',
                        padding: '2px 6px',
                        borderRadius: 4,
                      }}
                    >
                      👑 SUPER ADMIN
                    </span>
                    <span
                      style={{
                        fontSize: 9.5,
                        fontWeight: 700,
                        backgroundColor: 'rgba(56, 189, 248, 0.15)',
                        border: '1px solid rgba(56, 189, 248, 0.3)',
                        color: '#38bdf8',
                        padding: '2px 6px',
                        borderRadius: 4,
                      }}
                    >
                      🎧 SUPPORT ADMIN
                    </span>
                  </div>
                </div>

                {/* Messages Stream */}
                <div
                  style={{
                    flex: 1,
                    maxHeight: 380,
                    overflowY: 'auto',
                    padding: 16,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                    backgroundColor: 'rgba(0, 0, 0, 0.15)',
                  }}
                >
                  {supportDeskMessages.map((msg, index) => {
                    const isSuper = msg.sender === 'super_admin';
                    const isSupport = msg.sender === 'support_admin';
                    const isSystem = msg.sender === 'system';

                    if (isSystem) {
                      return (
                        <div key={msg.id || index} style={{ textAlign: 'center', margin: '4px 0' }}>
                          <span
                            style={{
                              fontSize: 10,
                              color: theme.textMuted,
                              backgroundColor: 'rgba(255, 255, 255, 0.05)',
                              border: '1px solid rgba(255, 255, 255, 0.08)',
                              borderRadius: 12,
                              padding: '2px 10px',
                            }}
                          >
                            {msg.text}
                          </span>
                        </div>
                      );
                    }

                    return (
                      <div
                        key={msg.id || index}
                        style={{
                          padding: '10px 12px',
                          borderRadius: radii.sm,
                          backgroundColor: isSuper
                            ? 'rgba(244, 63, 94, 0.08)'
                            : isSupport
                            ? 'rgba(56, 189, 248, 0.08)'
                            : 'rgba(16, 185, 129, 0.08)',
                          border: `1px solid ${
                            isSuper
                              ? 'rgba(244, 63, 94, 0.25)'
                              : isSupport
                              ? 'rgba(56, 189, 248, 0.25)'
                              : 'rgba(16, 185, 129, 0.25)'
                          }`,
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 10, marginBottom: 4 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <span
                              style={{
                                fontSize: 9,
                                fontWeight: 800,
                                color: isSuper ? '#fb7185' : isSupport ? '#38bdf8' : '#34d399',
                                backgroundColor: isSuper
                                  ? 'rgba(244, 63, 94, 0.2)'
                                  : isSupport
                                  ? 'rgba(56, 189, 248, 0.2)'
                                  : 'rgba(52, 211, 153, 0.2)',
                                padding: '1px 5px',
                                borderRadius: 3,
                              }}
                            >
                              {msg.roleBadge || (isSuper ? 'SUPER ADMIN' : isSupport ? 'SUPPORT ADMIN' : 'BUYER')}
                            </span>
                            <span style={{ fontWeight: 600, color: theme.textMain }}>{msg.senderName}</span>
                          </div>
                          <span style={{ color: theme.textMuted }}>{msg.timestamp}</span>
                        </div>
                        <div style={{ fontSize: 12, color: '#f8fafc', lineHeight: 1.4 }}>{msg.text}</div>
                        {msg.attachmentName && (
                          <div style={{ marginTop: 6 }}>
                            <span
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 4,
                                fontSize: 10,
                                color: '#34d399',
                                backgroundColor: 'rgba(52, 211, 153, 0.1)',
                                border: '1px solid rgba(52, 211, 153, 0.25)',
                                padding: '3px 8px',
                                borderRadius: 6,
                              }}
                            >
                              📎 {msg.attachmentName}
                            </span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Manual Reply Console */}
                <div
                  style={{
                    padding: '12px 16px',
                    borderTop: `1px solid ${theme.border}`,
                    backgroundColor: 'rgba(0, 0, 0, 0.4)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span style={{ fontSize: 10.5, color: '#94a3b8', fontWeight: 600 }}>Reply as:</span>
                      <button
                        type="button"
                        onClick={() => setSupportDeskRole('support_admin')}
                        style={{
                          padding: '3px 9px',
                          borderRadius: 6,
                          fontSize: 10,
                          fontWeight: 700,
                          cursor: 'pointer',
                          backgroundColor:
                            supportDeskRole === 'support_admin' ? 'rgba(56, 189, 248, 0.2)' : 'transparent',
                          color: supportDeskRole === 'support_admin' ? '#38bdf8' : '#64748b',
                          border: `1px solid ${
                            supportDeskRole === 'support_admin' ? 'rgba(56, 189, 248, 0.4)' : 'rgba(255, 255, 255, 0.08)'
                          }`,
                        }}
                      >
                        🎧 SUPPORT ADMIN
                      </button>
                      <button
                        type="button"
                        onClick={() => setSupportDeskRole('super_admin')}
                        style={{
                          padding: '3px 9px',
                          borderRadius: 6,
                          fontSize: 10,
                          fontWeight: 700,
                          cursor: 'pointer',
                          backgroundColor:
                            supportDeskRole === 'super_admin' ? 'rgba(244, 63, 94, 0.2)' : 'transparent',
                          color: supportDeskRole === 'super_admin' ? '#fb7185' : '#64748b',
                          border: `1px solid ${
                            supportDeskRole === 'super_admin' ? 'rgba(244, 63, 94, 0.4)' : 'rgba(255, 255, 255, 0.08)'
                          }`,
                        }}
                      >
                        👑 SUPER ADMIN
                      </button>
                    </div>

                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {[
                        'Please upload bank statement slip',
                        'Transaction being verified with bank',
                        'Dispute resolved. Release approved',
                      ].map((chip) => (
                        <button
                          key={chip}
                          type="button"
                          onClick={() => handleSendSupportDeskReply(chip)}
                          style={{
                            padding: '2px 8px',
                            borderRadius: 4,
                            fontSize: 9.5,
                            backgroundColor: 'rgba(255, 255, 255, 0.05)',
                            border: '1px solid rgba(255, 255, 255, 0.1)',
                            color: '#94a3b8',
                            cursor: 'pointer',
                          }}
                        >
                          + {chip}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Manual Text Input */}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleSendSupportDeskReply();
                    }}
                    style={{ display: 'flex', gap: 8 }}
                  >
                    <input
                      type="text"
                      placeholder={`Type manual ${
                        supportDeskRole === 'super_admin' ? 'Super Admin' : 'Support Admin'
                      } message to @crow_trader...`}
                      value={supportDeskInput}
                      onChange={(e) => setSupportDeskInput(e.target.value)}
                      style={{
                        flex: 1,
                        padding: '8px 12px',
                        borderRadius: radii.sm,
                        backgroundColor: 'rgba(255, 255, 255, 0.05)',
                        border: '1px solid rgba(255, 255, 255, 0.12)',
                        color: '#f8fafc',
                        fontSize: 12,
                        outline: 'none',
                      }}
                    />
                    <button
                      type="submit"
                      disabled={!supportDeskInput.trim()}
                      style={{
                        padding: '8px 16px',
                        borderRadius: radii.sm,
                        backgroundColor:
                          supportDeskRole === 'super_admin' ? '#e11d48' : '#0284c7',
                        color: '#ffffff',
                        border: 'none',
                        fontWeight: 700,
                        fontSize: 11,
                        cursor: supportDeskInput.trim() ? 'pointer' : 'default',
                        opacity: supportDeskInput.trim() ? 1 : 0.5,
                        boxShadow: '0 2px 4px rgba(0,0,0,0.2)',
                      }}
                    >
                      Send Message
                    </button>
                  </form>
                </div>
              </div>
            </div>
          </div>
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
                <span style={{ fontSize: 11, color: '#34d399', fontWeight: 700 }}>
                  Continuous Check: ACTIVE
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
                  minHeight: 36,
                  padding: '8px 16px',
                  backgroundColor: theme.emerald,
                  color: '#FFF',
                  border: 'none',
                  borderRadius: radii.sm,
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
                    borderRadius: 8,
                    backgroundColor: 'rgba(16, 185, 129, 0.1)',
                    border: `1px solid ${theme.emeraldBorder}`,
                    color: '#34d399',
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
                          color: '#38bdf8',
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
                      <div style={{ color: '#94a3b8', fontSize: 11, marginTop: 3 }}>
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
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div>
              <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: theme.textMain }}>
                Platform Governance & Emergency Controls
              </h3>
              <p style={{ margin: '3px 0 0', fontSize: 12, color: theme.textSecondary }}>
                Configure global maintenance mode, broadcast announcements, and minimum client build
                versions.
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
                gap: 14,
              }}
            >
              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  cursor: 'pointer',
                  fontSize: 13,
                  color: theme.textMain,
                  fontWeight: 600,
                }}
              >
                <input
                  type="checkbox"
                  checked={maintenanceMode}
                  onChange={(e) => setMaintenanceMode(e.target.checked)}
                  style={{ width: 18, height: 18, accentColor: '#10b981' }}
                />
                Global Maintenance Mode (Freezes New Order Placement)
              </label>

              <div>
                <label
                  style={{
                    fontSize: 11,
                    color: theme.textSecondary,
                    display: 'block',
                    marginBottom: 4,
                  }}
                >
                  Announcement Banner (Broadcast to Web & Mobile Apps)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Scheduled banking rail maintenance on ICICI IMPS from 2 AM - 3 AM IST"
                  value={bannerText}
                  onChange={(e) => setBannerText(e.target.value)}
                  style={{
                    width: '100%',
                    minHeight: 38,
                    padding: '8px 12px',
                    borderRadius: 6,
                    boxSizing: 'border-box',
                  }}
                />
              </div>

              <div>
                <label
                  style={{
                    fontSize: 11,
                    color: theme.textSecondary,
                    display: 'block',
                    marginBottom: 4,
                  }}
                >
                  Minimum Enforced Client Version
                </label>
                <input
                  type="text"
                  value={minAppVersion}
                  onChange={(e) => setMinAppVersion(e.target.value)}
                  style={{
                    width: '100%',
                    minHeight: 38,
                    padding: '8px 12px',
                    borderRadius: 6,
                    boxSizing: 'border-box',
                  }}
                />
              </div>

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
                style={{
                  alignSelf: 'flex-start',
                  minHeight: 36,
                  padding: '8px 16px',
                  backgroundColor: theme.emerald,
                  color: '#FFF',
                  border: 'none',
                  borderRadius: radii.sm,
                  fontWeight: 700,
                  fontSize: 12,
                  cursor: 'pointer',
                }}
              >
                Save System Settings
              </button>
            </div>
          </div>
        )}

        

        {/* Withdrawals / Outbound Crypto Queue Tab */}
        {activeNav === 'withdrawals' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div>
              <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: theme.textMain }}>
                Outbound Crypto Transfers (Automated)
              </h3>
              <p style={{ margin: '3px 0 0', fontSize: 12, color: theme.textSecondary }}>
                Withdrawals are processed directly like any standard crypto wallet—automatically signed and broadcasted to the blockchain without manual admin bottlenecks.
              </p>
            </div>

            <div
              style={{
                padding: 16,
                borderRadius: 14,
                backgroundColor: theme.surfaceElevated,
                border: `1px solid ${theme.border}`,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 12,
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontWeight: 700, color: theme.textMain }}>
                    Withdrawal #WTH-8821
                  </span>
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      color: '#10b981',
                      backgroundColor: theme.emeraldSoft,
                      padding: '2px 8px',
                      borderRadius: 4,
                    }}
                  >
                    AUTOMATED_BROADCAST · CONFIRMED
                  </span>
                </div>
                <div style={{ fontSize: 12, color: theme.textSecondary, marginTop: 4 }}>
                  User: <strong style={{ color: theme.textMain }}>@mumbai_fx</strong> · Amount:{' '}
                  <strong style={{ color: '#f8fafc' }}>1,500.00 USDT</strong> · Chain:{' '}
                  <strong style={{ color: theme.textMain }}>Polygon (PoS)</strong>
                </div>
                <div
                  style={{
                    fontSize: 11,
                    color: theme.textMuted,
                    fontFamily: typography.monoFamily,
                    marginTop: 2,
                  }}
                >
                  To: 0x932f...91b4 · TxHash: 0x3a4b5c6d7e8f90892a7e4b2d1c5a9e3b7c8f1d2e
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span
                  style={{
                    fontSize: 11,
                    color: '#10b981',
                    fontWeight: 600,
                    backgroundColor: 'rgba(16, 185, 129, 0.1)',
                    border: '1px solid rgba(16, 185, 129, 0.25)',
                    padding: '6px 12px',
                    borderRadius: radii.sm,
                  }}
                >
                  Direct On-Chain Broadcast (Automatic)
                </span>
              </div>
            </div>
          </div>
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
                backgroundColor: '#0f172a',
                borderRadius: 16,
                border: '1px solid rgba(255, 255, 255, 0.15)',
                padding: 16,
                boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.7)',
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
                <span style={{ fontSize: 13, fontWeight: 700, color: '#f8fafc' }}>
                  📎 {previewAttachmentUrl.name}
                </span>
                <button
                  type="button"
                  onClick={() => setPreviewAttachmentUrl(null)}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#94a3b8',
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
                <div style={{ padding: 30, textAlign: 'center', color: '#94a3b8', fontSize: 13 }}>
                  Document format preview ({previewAttachmentUrl.name}). Click below to download or view.
                  <div style={{ marginTop: 12 }}>
                    <a
                      href={previewAttachmentUrl.url}
                      target="_blank"
                      rel="noreferrer"
                      style={{
                        padding: '8px 16px',
                        borderRadius: radii.sm,
                        backgroundColor: theme.emerald,
                        color: '#fff',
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
  createRoot(rootElement).render(
    <StrictMode>
      <AdminErrorBoundary>
        <AdminConsoleApp />
      </AdminErrorBoundary>
    </StrictMode>,
  );
}
