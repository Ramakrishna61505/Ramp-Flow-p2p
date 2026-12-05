import { useState } from 'react';

interface FeatureAction {
  id: string;
  category: 'Risk & Accounts' | 'Security & RBAC' | 'P2P Escrow' | 'Fee Engine' | 'Ledger & Audit';
  title: string;
  badge: string;
  badgeColor: string;
  description: string;
  permissions: 'SUPER_ADMIN' | 'SUPPORT_ADMIN & SUPER_ADMIN';
  steps: string[];
  impact: string;
}

const FEATURE_ACTIONS: FeatureAction[] = [
  {
    id: 'block-user',
    category: 'Risk & Accounts',
    title: 'Instant User Freezing & Velocity Lock',
    badge: 'Immediate Action',
    badgeColor: '#f43f5e',
    description:
      'Instantly halts all trading, deposit, and order creation privileges for a user when risk anomaly or rapid velocity is detected.',
    permissions: 'SUPPORT_ADMIN & SUPER_ADMIN',
    steps: [
      'Locate user under the Users module or search by wallet handle.',
      'Click "Block" and supply a regulatory or velocity reason (e.g. "Manual velocity check").',
      'The user app instantly detects the block via live sync, freezing all trade inputs and showing the red compliance banner.',
    ],
    impact: 'Freezes trading without cancelling existing custodial escrows until investigated.',
  },
  {
    id: 'restore-user',
    category: 'Risk & Accounts',
    title: 'Account Clearance & Restoration',
    badge: 'Safe Recovery',
    badgeColor: '#B9FF66',
    description:
      'Re-enables full trading access for a blocked user once KYC identity, bank passbook, or clean UPI VPA is verified.',
    permissions: 'SUPPORT_ADMIN & SUPER_ADMIN',
    steps: [
      'Select a blocked user in the Users list.',
      'Verify counterparty payment proof or completed compliance checks.',
      'Click "Restore". The user status immediately returns to ACTIVE across all web and mobile sessions.',
    ],
    impact: 'Restores complete order placement and peer-to-peer execution in real time.',
  },
  {
    id: 'ban-user',
    category: 'Risk & Accounts',
    title: 'Permanent Policy Ban & Order Escalation',
    badge: 'Step-Up Required',
    badgeColor: '#f59e0b',
    description:
      'Permanently bans a fraudulent actor, terminates active advertising listings, and automatically moves open orders to DISPUTED status.',
    permissions: 'SUPER_ADMIN',
    steps: [
      'Enable Step-Up Re-Authentication toggle (simulating hardware token verification).',
      'Click "Ban" on the target user record.',
      'All open ads are taken offline; active orders move to the Dispute Arbitration queue for safe custodial resolution.',
    ],
    impact: 'Permanent lockout. All open transactions are safely routed to dispute arbitration.',
  },
  {
    id: 'stepup-auth',
    category: 'Security & RBAC',
    title: 'Dual-Control Step-Up Re-Authentication',
    badge: 'High Security',
    badgeColor: '#B9FF66',
    description:
      'Enforces biometric or hardware security token confirmation before allowing any destructive administrative operation.',
    permissions: 'SUPER_ADMIN',
    steps: [
      'Switch between SUPER_ADMIN and SUPPORT_ADMIN to test permission boundary enforcement.',
      'High-impact actions (Banning, Fee modifications, Fee wallet redirection) will reject execution unless Step-Up Re-Auth is verified.',
      'Failed attempts are logged directly to the immutable audit ledger with actor attribution.',
    ],
    impact: 'Prevents unauthorized or compromised admin sessions from executing rogue commands.',
  },
  {
    id: 'escrow-arbitration',
    category: 'P2P Escrow',
    title: 'Double-Entry Custodial Escrow Arbitration',
    badge: 'Zero Slippage',
    badgeColor: '#B9FF66',
    description:
      'Inspects cryptographic lock state and Indian bank UTR transfer slips to release crypto to buyer or refund seller.',
    permissions: 'SUPPORT_ADMIN & SUPER_ADMIN',
    steps: [
      'Inspect counterparty bank transaction reference (UTR) and matching UPI VPA handle.',
      'Verify that USDT (TRC20, BEP20, Polygon) or USDC (Polygon) is held in multi-sig safe lock.',
      'Execute atomic double-entry release to buyer or issue seller release refund.',
    ],
    impact: 'Guarantees 100% solvency and eliminates counterparty default risk.',
  },
  {
    id: 'fee-config',
    category: 'Fee Engine',
    title: 'Dynamic Asset Fee & Timelocked Safe Wallet',
    badge: 'Treasury Guard',
    badgeColor: '#a855f7',
    description:
      'Manages platform fee basis points (bps) for USDT and USDC, and manages the timelocked owner treasury wallet address.',
    permissions: 'SUPER_ADMIN',
    steps: [
      'Adjust Buyer and Seller fee bps (e.g. 50 bps = 0.5%).',
      'Specify multi-sig owner treasury wallet address.',
      'Enforces a mandatory 48-hour safety cooldown period before destination changes become effective.',
    ],
    impact: 'Protects protocol treasury funds from sudden address hijacking or manipulation.',
  },
  {
    id: 'reconciliation-audit',
    category: 'Ledger & Audit',
    title: 'Continuous Balance Reconciliation & Audit Logs',
    badge: 'Cryptographic Proof',
    badgeColor: '#B9FF66',
    description:
      'Executes zero-discrepancy balance audits across internal double-entry ledgers against on-chain custodial reserves.',
    permissions: 'SUPPORT_ADMIN & SUPER_ADMIN',
    steps: [
      'Click "Run Ledger Reconciliation" to trigger automated balance verification.',
      'All user balances, platform fees, and custodial vaults are audited for 0-delta discrepancy.',
      'Every administrative event is stamped chronologically into the immutable audit table.',
    ],
    impact: 'Provides institutional-grade auditability and regulatory compliance reporting.',
  },
];

export function FeatureActionsCatalog() {
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [expandedActionId, setExpandedActionId] = useState<string | null>('block-user');

  const categories = [
    'All',
    'Risk & Accounts',
    'Security & RBAC',
    'P2P Escrow',
    'Fee Engine',
    'Ledger & Audit',
  ];

  const filtered =
    selectedCategory === 'All'
      ? FEATURE_ACTIONS
      : FEATURE_ACTIONS.filter((a) => a.category === selectedCategory);

  return (
    <div
      style={{
        borderRadius: 16,
        backgroundColor: 'var(--admin-surface, #1E1F1E)',
        border: '1px solid var(--admin-border, rgba(255, 255, 255, 0.08))',
        padding: 20,
        boxShadow: '0 8px 30px rgba(0, 0, 0, 0.35)',
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 12,
          marginBottom: 16,
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: '#FFFFFF' }}>
              Admin Console Capabilities & Action Directory
            </h3>
            <span
              style={{
                fontSize: 10,
                fontWeight: 700,
                backgroundColor: 'rgba(185, 255, 102, 0.15)',
                color: '#B9FF66',
                padding: '2px 8px',
                borderRadius: 12,
                border: '1px solid rgba(185, 255, 102, 0.3)',
              }}
            >
              {FEATURE_ACTIONS.length} ACTIONS AVAILABLE
            </span>
          </div>
          <p style={{ margin: '4px 0 0', fontSize: 12, color: '#B0B0B0' }}>
            Reference guide for institutional controls, compliance enforcement, and risk operations.
          </p>
        </div>

        {/* Category Pills */}
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              style={{
                padding: '5px 10px',
                borderRadius: 8,
                border:
                  selectedCategory === cat
                    ? '1px solid rgba(185, 255, 102, 0.3)'
                    : '1px solid var(--admin-border, rgba(255, 255, 255, 0.08))',
                backgroundColor:
                  selectedCategory === cat
                    ? 'rgba(185, 255, 102, 0.15)'
                    : 'rgba(255, 255, 255, 0.02)',
                color: selectedCategory === cat ? '#B9FF66' : '#B0B0B0',
                fontSize: 11,
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Actions List */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {filtered.map((action) => {
          const isExpanded = expandedActionId === action.id;
          return (
            <div
              key={action.id}
              style={{
                borderRadius: 12,
                backgroundColor: isExpanded
                  ? 'var(--admin-surface-elevated, #252625)'
                  : 'rgba(255, 255, 255, 0.02)',
                border: isExpanded
                  ? '1px solid rgba(185, 255, 102, 0.3)'
                  : '1px solid var(--admin-border, rgba(255, 255, 255, 0.06))',
                overflow: 'hidden',
                transition: 'all 180ms ease',
              }}
            >
              {/* Header Row */}
              <div
                onClick={() => setExpandedActionId(isExpanded ? null : action.id)}
                style={{
                  padding: '12px 16px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  cursor: 'pointer',
                  userSelect: 'none',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: '50%',
                      backgroundColor: action.badgeColor,
                    }}
                  />
                  <div>
                    <span style={{ fontSize: 13, fontWeight: 700, color: '#FFFFFF' }}>
                      {action.title}
                    </span>
                    <span
                      style={{
                        marginLeft: 8,
                        fontSize: 10,
                        fontWeight: 600,
                        color: '#B0B0B0',
                      }}
                    >
                      {action.category}
                    </span>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span
                    style={{
                      fontSize: 10,
                      fontWeight: 700,
                      padding: '2px 8px',
                      borderRadius: 6,
                      backgroundColor: `${action.badgeColor}20`,
                      color: action.badgeColor,
                      border: `1px solid ${action.badgeColor}40`,
                    }}
                  >
                    {action.badge}
                  </span>
                  <span
                    style={{
                      fontSize: 12,
                      color: '#B0B0B0',
                      transform: isExpanded ? 'rotate(180deg)' : 'none',
                      transition: 'transform 0.2s',
                    }}
                  >
                    ▼
                  </span>
                </div>
              </div>

              {/* Expanded Details Body */}
              {isExpanded && (
                <div
                  style={{
                    padding: '0 16px 16px 16px',
                    borderTop: '1px solid var(--admin-border, rgba(255, 255, 255, 0.06))',
                    marginTop: 4,
                    paddingTop: 12,
                    fontSize: 12,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                  }}
                >
                  <p style={{ margin: 0, color: '#B0B0B0', lineHeight: 1.5 }}>
                    {action.description}
                  </p>

                  <div
                    style={{
                      padding: 10,
                      borderRadius: 8,
                      backgroundColor: 'rgba(0, 0, 0, 0.25)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 6,
                    }}
                  >
                    <span
                      style={{
                        fontSize: 11,
                        fontWeight: 700,
                        color: '#FFFFFF',
                        textTransform: 'uppercase',
                      }}
                    >
                      Operational Workflow:
                    </span>
                    {action.steps.map((st, i) => (
                      <div key={i} style={{ display: 'flex', gap: 8, color: '#cbd5e1' }}>
                        <span style={{ color: '#B9FF66', fontWeight: 700 }}>{i + 1}.</span>
                        <span>{st}</span>
                      </div>
                    ))}
                  </div>

                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      fontSize: 11,
                      color: '#B0B0B0',
                      paddingTop: 4,
                    }}
                  >
                    <span>
                      Required Role:{' '}
                      <strong style={{ color: '#FFFFFF' }}>{action.permissions}</strong>
                    </span>
                    <span>
                      Impact: <strong style={{ color: '#B9FF66' }}>{action.impact}</strong>
                    </span>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
