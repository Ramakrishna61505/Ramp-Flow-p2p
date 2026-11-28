import type { AccountStatus, AdminRole, AssetSymbol, NetworkCode } from '@ramp-flow/types';

export type AdminAction =
  | 'VIEW_METRICS'
  | 'SEARCH_USERS'
  | 'BLOCK_USER'
  | 'RESTORE_USER'
  | 'BAN_USER'
  | 'FEE_CHANGE'
  | 'FEE_DESTINATION'
  | 'TOGGLE_NETWORK'
  | 'APPROVE_WITHDRAWAL'
  | 'BALANCE_ADJUSTMENT'
  | 'SYSTEM_SETTINGS';

const SUPER_ADMIN_ONLY_ACTIONS = new Set<AdminAction>([
  'BAN_USER',
  'FEE_CHANGE',
  'FEE_DESTINATION',
  'TOGGLE_NETWORK',
  'APPROVE_WITHDRAWAL',
  'BALANCE_ADJUSTMENT',
  'SYSTEM_SETTINGS',
]);

const REAUTH_REQUIRED_ACTIONS = new Set<AdminAction>([
  'BAN_USER',
  'FEE_CHANGE',
  'FEE_DESTINATION',
  'TOGGLE_NETWORK',
  'APPROVE_WITHDRAWAL',
  'BALANCE_ADJUSTMENT',
  'SYSTEM_SETTINGS',
]);

export function assertAdminPermission(params: {
  role: AdminRole;
  action: AdminAction;
  reauthVerified?: boolean;
}): void {
  if (SUPER_ADMIN_ONLY_ACTIONS.has(params.action) && params.role !== 'SUPER_ADMIN') {
    throw new Error(`Action ${params.action} requires SUPER_ADMIN role`);
  }
  if (REAUTH_REQUIRED_ACTIONS.has(params.action) && !params.reauthVerified) {
    throw new Error(`Action ${params.action} requires admin re-authentication`);
  }
}

export interface AdminUserSummary {
  id: string;
  walletName: string;
  accountStatus: AccountStatus;
  statusReason: string | null;
  activeSessionCount: number;
  onlineAdCount: number;
  openOrderIds: string[];
}

export interface AdminAuditLog {
  actorUserId: string;
  actorRole: AdminRole;
  action: AdminAction;
  targetId: string;
  reason: string;
  beforeState: Record<string, unknown>;
  afterState: Record<string, unknown>;
  timestamp: string;
}

export interface SystemSettingsState {
  maintenanceMode: boolean;
  announcementBanner: string;
  minAppVersion: string;
}

export class AdminConsoleService {
  private readonly auditLogs: AdminAuditLog[] = [];
  private settings: SystemSettingsState = {
    maintenanceMode: false,
    announcementBanner: '',
    minAppVersion: '0.1.0',
  };

  getAuditLogs(): readonly AdminAuditLog[] {
    return this.auditLogs;
  }

  getSystemSettings(): SystemSettingsState {
    return { ...this.settings };
  }

  blockUser(params: {
    adminId: string;
    role: AdminRole;
    user: AdminUserSummary;
    reason: string;
  }): AdminUserSummary {
    assertAdminPermission({ role: params.role, action: 'BLOCK_USER' });
    if (!params.reason.trim()) {
      throw new Error('Reason is mandatory');
    }
    const prevStatus = params.user.accountStatus;
    params.user.accountStatus = 'BLOCKED';
    params.user.statusReason = params.reason.trim();

    this.auditLogs.push({
      actorUserId: params.adminId,
      actorRole: params.role,
      action: 'BLOCK_USER',
      targetId: params.user.id,
      reason: params.reason.trim(),
      beforeState: { accountStatus: prevStatus },
      afterState: { accountStatus: 'BLOCKED' },
      timestamp: new Date().toISOString(),
    });
    return params.user;
  }

  restoreUser(params: {
    adminId: string;
    role: AdminRole;
    user: AdminUserSummary;
    reason: string;
  }): AdminUserSummary {
    assertAdminPermission({ role: params.role, action: 'RESTORE_USER' });
    if (!params.reason.trim()) {
      throw new Error('Reason is mandatory');
    }
    const prevStatus = params.user.accountStatus;
    params.user.accountStatus = 'ACTIVE';
    params.user.statusReason = null;

    this.auditLogs.push({
      actorUserId: params.adminId,
      actorRole: params.role,
      action: 'RESTORE_USER',
      targetId: params.user.id,
      reason: params.reason.trim(),
      beforeState: { accountStatus: prevStatus },
      afterState: { accountStatus: 'ACTIVE' },
      timestamp: new Date().toISOString(),
    });
    return params.user;
  }

  banUser(params: {
    adminId: string;
    role: AdminRole;
    user: AdminUserSummary;
    reason: string;
    reauthVerified: boolean;
  }): { user: AdminUserSummary; disputedOrders: string[] } {
    assertAdminPermission({
      role: params.role,
      action: 'BAN_USER',
      reauthVerified: params.reauthVerified,
    });
    if (!params.reason.trim()) {
      throw new Error('Reason is mandatory');
    }

    const prevState = {
      accountStatus: params.user.accountStatus,
      activeSessionCount: params.user.activeSessionCount,
      onlineAdCount: params.user.onlineAdCount,
    };

    params.user.accountStatus = 'BANNED';
    params.user.statusReason = params.reason.trim();
    params.user.activeSessionCount = 0;
    params.user.onlineAdCount = 0;
    const disputedOrders = [...params.user.openOrderIds];

    this.auditLogs.push({
      actorUserId: params.adminId,
      actorRole: params.role,
      action: 'BAN_USER',
      targetId: params.user.id,
      reason: params.reason.trim(),
      beforeState: prevState,
      afterState: {
        accountStatus: 'BANNED',
        activeSessionCount: 0,
        onlineAdCount: 0,
        disputedOrders,
      },
      timestamp: new Date().toISOString(),
    });

    return { user: params.user, disputedOrders };
  }

  updateFeeConfig(params: {
    adminId: string;
    role: AdminRole;
    asset: AssetSymbol;
    buyerFeeBps: number;
    sellerFeeBps: number;
    reason: string;
    reauthVerified: boolean;
  }): { asset: AssetSymbol; buyerFeeBps: number; sellerFeeBps: number } {
    assertAdminPermission({
      role: params.role,
      action: 'FEE_CHANGE',
      reauthVerified: params.reauthVerified,
    });
    if (params.buyerFeeBps < 0 || params.sellerFeeBps < 0) {
      throw new Error('Fee bps must be non-negative');
    }

    this.auditLogs.push({
      actorUserId: params.adminId,
      actorRole: params.role,
      action: 'FEE_CHANGE',
      targetId: params.asset,
      reason: params.reason.trim() || 'Fee configuration update',
      beforeState: {},
      afterState: {
        asset: params.asset,
        buyerFeeBps: params.buyerFeeBps,
        sellerFeeBps: params.sellerFeeBps,
      },
      timestamp: new Date().toISOString(),
    });

    return {
      asset: params.asset,
      buyerFeeBps: params.buyerFeeBps,
      sellerFeeBps: params.sellerFeeBps,
    };
  }

  setFeeDestination(params: {
    adminId: string;
    role: AdminRole;
    asset: AssetSymbol;
    network: NetworkCode;
    ownerWalletAddress: string;
    reason: string;
    reauthVerified: boolean;
  }): { status: 'PENDING_VERIFICATION'; cooldownHours: number } {
    assertAdminPermission({
      role: params.role,
      action: 'FEE_DESTINATION',
      reauthVerified: params.reauthVerified,
    });
    if (!params.ownerWalletAddress.trim()) {
      throw new Error('Owner wallet address is required');
    }

    this.auditLogs.push({
      actorUserId: params.adminId,
      actorRole: params.role,
      action: 'FEE_DESTINATION',
      targetId: `${params.asset}:${params.network}`,
      reason: params.reason.trim() || 'Fee wallet updated',
      beforeState: {},
      afterState: { ownerWalletAddress: params.ownerWalletAddress.trim(), cooldownHours: 24 },
      timestamp: new Date().toISOString(),
    });

    return { status: 'PENDING_VERIFICATION', cooldownHours: 24 };
  }

  updateSystemSettings(params: {
    adminId: string;
    role: AdminRole;
    next: SystemSettingsState;
    reason: string;
    reauthVerified: boolean;
  }): SystemSettingsState {
    assertAdminPermission({
      role: params.role,
      action: 'SYSTEM_SETTINGS',
      reauthVerified: params.reauthVerified,
    });
    const prev = { ...this.settings };
    this.settings = { ...params.next };

    this.auditLogs.push({
      actorUserId: params.adminId,
      actorRole: params.role,
      action: 'SYSTEM_SETTINGS',
      targetId: 'system_settings',
      reason: params.reason.trim() || 'System settings update',
      beforeState: { ...prev },
      afterState: { ...this.settings },
      timestamp: new Date().toISOString(),
    });
    return this.getSystemSettings();
  }
}
