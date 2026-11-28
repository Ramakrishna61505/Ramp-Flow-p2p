import { describe, expect, it } from 'vitest';
import { AdminConsoleService, type AdminUserSummary, assertAdminPermission } from './index';

function makeUser(): AdminUserSummary {
  return {
    id: 'usr-1',
    walletName: 'crow_user1',
    accountStatus: 'ACTIVE',
    statusReason: null,
    activeSessionCount: 2,
    onlineAdCount: 3,
    openOrderIds: ['ord-10', 'ord-11'],
  };
}

describe('AdminConsoleService RBAC, re-auth, and audit logs', () => {
  it('blocks SUPPORT_ADMIN from SUPER_ADMIN-only actions', () => {
    const service = new AdminConsoleService();
    const user = makeUser();

    // SUPPORT_ADMIN can block and restore a user
    service.blockUser({
      adminId: 'support-1',
      role: 'SUPPORT_ADMIN',
      user,
      reason: 'Suspicious velocity',
    });
    expect(user.accountStatus).toBe('BLOCKED');

    service.restoreUser({
      adminId: 'support-1',
      role: 'SUPPORT_ADMIN',
      user,
      reason: 'Cleared review',
    });
    expect(user.accountStatus).toBe('ACTIVE');

    // SUPPORT_ADMIN cannot ban, change fees, or adjust balances
    expect(() =>
      service.banUser({
        adminId: 'support-1',
        role: 'SUPPORT_ADMIN',
        user,
        reason: 'Fraud',
        reauthVerified: true,
      }),
    ).toThrow('Action BAN_USER requires SUPER_ADMIN role');

    expect(() =>
      assertAdminPermission({
        role: 'SUPPORT_ADMIN',
        action: 'BALANCE_ADJUSTMENT',
        reauthVerified: true,
      }),
    ).toThrow('Action BALANCE_ADJUSTMENT requires SUPER_ADMIN role');
  });

  it('requires re-authentication for sensitive SUPER_ADMIN actions', () => {
    const service = new AdminConsoleService();

    expect(() =>
      service.updateFeeConfig({
        adminId: 'super-1',
        role: 'SUPER_ADMIN',
        asset: 'USDT',
        buyerFeeBps: 40,
        sellerFeeBps: 40,
        reason: 'Promo rate',
        reauthVerified: false,
      }),
    ).toThrow('Action FEE_CHANGE requires admin re-authentication');
  });

  it('bans user, revokes sessions/ads, moves open orders to DISPUTED, and writes audit log', () => {
    const service = new AdminConsoleService();
    const user = makeUser();

    const res = service.banUser({
      adminId: 'super-1',
      role: 'SUPER_ADMIN',
      user,
      reason: 'Confirmed fraud',
      reauthVerified: true,
    });

    expect(res.user.accountStatus).toBe('BANNED');
    expect(res.user.activeSessionCount).toBe(0);
    expect(res.user.onlineAdCount).toBe(0);
    expect(res.disputedOrders).toEqual(['ord-10', 'ord-11']);

    const logs = service.getAuditLogs();
    expect(logs).toHaveLength(1);
    expect(logs[0]?.action).toBe('BAN_USER');
    expect(logs[0]?.reason).toBe('Confirmed fraud');
  });
});
