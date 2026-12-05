import { describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { assertAccountAccess, createAuthService } from './auth';

describe('assertAccountAccess', () => {
  it('blocks BANNED users with their suspension reason', () => {
    const result = assertAccountAccess({
      id: 'user-1',
      walletName: 'crow_user',
      displayName: 'Crow User',
      walletNameInitialized: true,
      accountStatus: 'BANNED',
      statusReason: 'Repeated chargeback fraud',
      kycStatus: 'VERIFIED',
    });
    expect(result).toEqual({
      ok: false,
      error: {
        code: 'ACCOUNT_BANNED',
        message: 'Repeated chargeback fraud',
      },
    });
  });

  it('allows ACTIVE users', () => {
    const result = assertAccountAccess({
      id: 'user-1',
      walletName: 'crow_user',
      displayName: null,
      walletNameInitialized: true,
      accountStatus: 'ACTIVE',
      statusReason: null,
      kycStatus: 'NOT_STARTED',
    });
    expect(result.ok).toBe(true);
  });

  it.each(['BLOCKED', 'PENDING_REVIEW'] as const)(
    'blocks %s accounts from protected workflows',
    (accountStatus) => {
      const result = assertAccountAccess({
        id: 'user-2',
        walletName: 'crow_limited',
        displayName: null,
        walletNameInitialized: true,
        accountStatus,
        statusReason: null,
        kycStatus: 'NOT_STARTED',
      });

      expect(result).toEqual({
        ok: false,
        error: {
          code: 'ACCOUNT_NOT_ACTIVE',
          message: 'Your account is not active.',
        },
      });
    },
  );
});

describe('createAuthService', () => {
  it('rejects invalid email before calling Supabase', async () => {
    const signInWithOtp = vi.fn();
    const mockClient = { auth: { signInWithOtp } } as unknown as SupabaseClient;
    const auth = createAuthService(mockClient);

    const res = await auth.sendEmailOtp('not-an-email');
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.code).toBe('INVALID_EMAIL');
    }
    expect(signInWithOtp).not.toHaveBeenCalled();
  });

  it('uses the requested account-creation policy when sending an email OTP', async () => {
    const signInWithOtp = vi.fn().mockResolvedValue({ error: null });
    const mockClient = { auth: { signInWithOtp } } as unknown as SupabaseClient;
    const auth = createAuthService(mockClient);

    await auth.sendEmailOtp('trader@example.test', false);
    await auth.sendEmailOtp('new-trader@example.test', true);

    expect(signInWithOtp).toHaveBeenNthCalledWith(1, {
      email: 'trader@example.test',
      options: { shouldCreateUser: false },
    });
    expect(signInWithOtp).toHaveBeenNthCalledWith(2, {
      email: 'new-trader@example.test',
      options: { shouldCreateUser: true },
    });
  });

  it('verifies a trimmed email OTP using Supabase email verification', async () => {
    const verifyOtp = vi.fn().mockResolvedValue({
      data: { user: { id: 'user-1' } },
      error: null,
    });
    const mockClient = { auth: { verifyOtp } } as unknown as SupabaseClient;
    const auth = createAuthService(mockClient);

    const result = await auth.verifyEmailOtp('trader@example.test', ' 123456 ');

    expect(verifyOtp).toHaveBeenCalledWith({
      email: 'trader@example.test',
      token: '123456',
      type: 'email',
    });
    expect(result).toEqual({ ok: true, data: { userId: 'user-1' } });
  });

  it('surfaces Supabase OTP verification failures', async () => {
    const verifyOtp = vi.fn().mockResolvedValue({
      data: { user: null },
      error: { message: 'Token has expired or is invalid' },
    });
    const mockClient = { auth: { verifyOtp } } as unknown as SupabaseClient;
    const auth = createAuthService(mockClient);

    const result = await auth.verifyEmailOtp('trader@example.test', '123456');

    expect(result).toEqual({
      ok: false,
      error: { code: 'AUTH_ERROR', message: 'Token has expired or is invalid' },
    });
  });

  it('rejects invalid wallet name before calling RPC', async () => {
    const rpc = vi.fn();
    const mockClient = { rpc } as unknown as SupabaseClient;
    const auth = createAuthService(mockClient);

    const res = await auth.claimWalletName('bad name!');
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.code).toBe('INVALID_WALLET_NAME');
    }
    expect(rpc).not.toHaveBeenCalled();
  });

  it('claims a valid wallet name via server RPC', async () => {
    const rpc = vi.fn().mockResolvedValue({
      data: {
        id: 'user-1',
        wallet_name: 'crow_alpha',
        display_name: 'Alpha',
        wallet_name_initialized: true,
        account_status: 'ACTIVE',
        status_reason: null,
        kyc_status: 'NOT_STARTED',
      },
      error: null,
    });
    const mockClient = { rpc } as unknown as SupabaseClient;
    const auth = createAuthService(mockClient);

    const res = await auth.claimWalletName('crow_alpha', 'Alpha');
    expect(rpc).toHaveBeenCalledWith('claim_wallet_name', {
      p_wallet_name: 'crow_alpha',
      p_display_name: 'Alpha',
    });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.walletName).toBe('crow_alpha');
      expect(res.data.walletNameInitialized).toBe(true);
    }
  });

  it('forces logout across all sessions and signs out globally', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: 2, error: null });
    const signOut = vi.fn().mockResolvedValue({ error: null });
    const mockClient = { rpc, auth: { signOut } } as unknown as SupabaseClient;
    const auth = createAuthService(mockClient);

    const res = await auth.forceLogoutAllSessions('Lost device');
    expect(rpc).toHaveBeenCalledWith('force_logout_all_sessions', {
      p_reason: 'Lost device',
    });
    expect(signOut).toHaveBeenCalledWith({ scope: 'global' });
    expect(res).toEqual({ ok: true, data: 2 });
  });
});
