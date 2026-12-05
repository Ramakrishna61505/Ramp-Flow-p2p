import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { RuntimeConfig } from '@ramp-flow/config';
import type { UserProfile, UserSessionRecord } from '@ramp-flow/types';
import { emailSchema, walletNameSchema } from '@ramp-flow/validation';

export interface AuthServiceError {
  code:
    | 'INVALID_EMAIL'
    | 'INVALID_WALLET_NAME'
    | 'ACCOUNT_BANNED'
    | 'ACCOUNT_CLOSED'
    | 'ACCOUNT_NOT_ACTIVE'
    | 'SESSION_REVOKED'
    | 'AUTH_ERROR';
  message: string;
}

export type AuthResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: AuthServiceError };

interface ProfileRow {
  id: string;
  wallet_name: string;
  display_name: string | null;
  wallet_name_initialized: boolean;
  account_status: UserProfile['accountStatus'];
  status_reason: string | null;
  kyc_status: UserProfile['kycStatus'];
}

interface SessionRow {
  id: string;
  user_id: string;
  device_label: string;
  platform: UserSessionRecord['platform'];
  is_revoked: boolean;
  revoked_at: string | null;
  revoked_reason: string | null;
  last_seen_at: string;
  created_at: string;
}

function mapProfile(row: ProfileRow): UserProfile {
  return {
    id: row.id,
    walletName: row.wallet_name,
    displayName: row.display_name,
    walletNameInitialized: row.wallet_name_initialized,
    accountStatus: row.account_status,
    statusReason: row.status_reason,
    kycStatus: row.kyc_status,
  };
}

function mapSession(row: SessionRow): UserSessionRecord {
  return {
    id: row.id,
    userId: row.user_id,
    deviceLabel: row.device_label,
    platform: row.platform,
    isRevoked: row.is_revoked,
    revokedAt: row.revoked_at,
    revokedReason: row.revoked_reason,
    lastSeenAt: row.last_seen_at,
    createdAt: row.created_at,
  };
}

/**
 * Evaluates whether a profile is permitted to access protected customer workflows.
 */
export function assertAccountAccess(profile: UserProfile): AuthResult<UserProfile> {
  if (profile.accountStatus === 'BANNED') {
    return {
      ok: false,
      error: {
        code: 'ACCOUNT_BANNED',
        message: profile.statusReason ?? 'Your account has been suspended.',
      },
    };
  }
  if (profile.accountStatus === 'CLOSED') {
    return {
      ok: false,
      error: {
        code: 'ACCOUNT_CLOSED',
        message: profile.statusReason ?? 'This account is closed.',
      },
    };
  }
  if (profile.accountStatus !== 'ACTIVE') {
    return {
      ok: false,
      error: {
        code: 'ACCOUNT_NOT_ACTIVE',
        message: profile.statusReason ?? 'Your account is not active.',
      },
    };
  }
  return { ok: true, data: profile };
}

/**
 * Creates a browser/mobile-safe Supabase client using only the public anon key.
 */
export function createSupabaseAnonClient(
  config: Pick<RuntimeConfig, 'supabaseUrl' | 'supabaseAnonKey'>,
): SupabaseClient {
  if (!config.supabaseUrl || !config.supabaseAnonKey) {
    throw new Error('Missing SUPABASE_URL or SUPABASE_ANON_KEY');
  }
  return createClient(config.supabaseUrl, config.supabaseAnonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
}

/**
 * Creates a Supabase client that keeps authenticated admin sessions in memory only.
 */
export function createSupabaseEphemeralClient(
  config: Pick<RuntimeConfig, 'supabaseUrl' | 'supabaseAnonKey'>,
  options: { detectSessionInUrl?: boolean } = {},
): SupabaseClient {
  if (!config.supabaseUrl || !config.supabaseAnonKey) {
    throw new Error('Missing SUPABASE_URL or SUPABASE_ANON_KEY');
  }
  return createClient(config.supabaseUrl, config.supabaseAnonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: true,
      detectSessionInUrl: options.detectSessionInUrl ?? true,
    },
  });
}

/**
 * Auth & session wrapper backed by Supabase Auth and Phase 2 server RPCs.
 */
export function createAuthService(client: SupabaseClient) {
  return {
    async sendEmailOtp(
      email: string,
      shouldCreateUser = false,
    ): Promise<AuthResult<null>> {
      const parsed = emailSchema.safeParse(email);
      if (!parsed.success) {
        return {
          ok: false,
          error: {
            code: 'INVALID_EMAIL',
            message: parsed.error.issues[0]?.message ?? 'Enter a valid email address',
          },
        };
      }
      const { error } = await client.auth.signInWithOtp({
        email: parsed.data,
        options: { shouldCreateUser },
      });
      if (error) {
        return { ok: false, error: { code: 'AUTH_ERROR', message: error.message } };
      }
      return { ok: true, data: null };
    },

    async verifyEmailOtp(email: string, token: string): Promise<AuthResult<{ userId: string }>> {
      const parsedEmail = emailSchema.safeParse(email);
      if (!parsedEmail.success) {
        return {
          ok: false,
          error: { code: 'INVALID_EMAIL', message: 'Enter a valid email address' },
        };
      }
      const { data, error } = await client.auth.verifyOtp({
        email: parsedEmail.data,
        token: token.trim(),
        type: 'email',
      });
      if (error || !data.user) {
        return {
          ok: false,
          error: { code: 'AUTH_ERROR', message: error?.message ?? 'Invalid verification code' },
        };
      }
      return { ok: true, data: { userId: data.user.id } };
    },

    async getMyProfile(): Promise<AuthResult<UserProfile>> {
      const { data: userData, error: userErr } = await client.auth.getUser();
      if (userErr || !userData.user) {
        return {
          ok: false,
          error: { code: 'AUTH_ERROR', message: userErr?.message ?? 'Not authenticated' },
        };
      }
      const { data, error } = await client
        .from('profiles')
        .select(
          'id, wallet_name, display_name, wallet_name_initialized, account_status, status_reason, kyc_status',
        )
        .eq('id', userData.user.id)
        .single<ProfileRow>();

      if (error || !data) {
        return {
          ok: false,
          error: { code: 'AUTH_ERROR', message: error?.message ?? 'Profile not found' },
        };
      }
      return assertAccountAccess(mapProfile(data));
    },

    async claimWalletName(
      walletName: string,
      displayName?: string,
    ): Promise<AuthResult<UserProfile>> {
      const parsed = walletNameSchema.safeParse(walletName);
      if (!parsed.success) {
        return {
          ok: false,
          error: {
            code: 'INVALID_WALLET_NAME',
            message:
              parsed.error.issues[0]?.message ??
              'Wallet name must be 3-20 characters using letters, numbers, or _',
          },
        };
      }
      const { data, error } = await client.rpc('claim_wallet_name', {
        p_wallet_name: parsed.data,
        p_display_name: displayName ?? null,
      });
      if (error || !data) {
        return {
          ok: false,
          error: { code: 'AUTH_ERROR', message: error?.message ?? 'Unable to claim wallet name' },
        };
      }
      return assertAccountAccess(mapProfile(data as ProfileRow));
    },

    async registerSession(
      deviceLabel: string,
      platform: UserSessionRecord['platform'],
    ): Promise<AuthResult<UserSessionRecord>> {
      const { data, error } = await client.rpc('register_user_session', {
        p_device_label: deviceLabel,
        p_platform: platform,
      });
      if (error || !data) {
        return {
          ok: false,
          error: { code: 'AUTH_ERROR', message: error?.message ?? 'Unable to register session' },
        };
      }
      return { ok: true, data: mapSession(data as SessionRow) };
    },

    async listMySessions(): Promise<AuthResult<UserSessionRecord[]>> {
      const { data, error } = await client
        .from('user_sessions')
        .select(
          'id, user_id, device_label, platform, is_revoked, revoked_at, revoked_reason, last_seen_at, created_at',
        )
        .order('created_at', { ascending: false });

      if (error || !data) {
        return {
          ok: false,
          error: { code: 'AUTH_ERROR', message: error?.message ?? 'Unable to list sessions' },
        };
      }
      return { ok: true, data: (data as SessionRow[]).map(mapSession) };
    },

    async revokeSession(sessionId: string, reason = 'User signed out'): Promise<AuthResult<null>> {
      const { error } = await client.rpc('revoke_user_session', {
        p_session_id: sessionId,
        p_reason: reason,
      });
      if (error) {
        return { ok: false, error: { code: 'AUTH_ERROR', message: error.message } };
      }
      return { ok: true, data: null };
    },

    async forceLogoutAllSessions(reason = 'User forced logout'): Promise<AuthResult<number>> {
      const { data, error } = await client.rpc('force_logout_all_sessions', {
        p_reason: reason,
      });
      if (error) {
        return { ok: false, error: { code: 'AUTH_ERROR', message: error.message } };
      }
      await client.auth.signOut({ scope: 'global' });
      return { ok: true, data: Number(data ?? 0) };
    },

    async signOut(): Promise<AuthResult<null>> {
      const { error } = await client.auth.signOut();
      if (error) {
        return { ok: false, error: { code: 'AUTH_ERROR', message: error.message } };
      }
      return { ok: true, data: null };
    },
  };
}
