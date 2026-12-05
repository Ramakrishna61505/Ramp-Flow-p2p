import {
  createAuthService,
  createSupabaseAnonClient,
  type AuthServiceError,
} from '@ramp-flow/api';

let authContext:
  | {
      client: ReturnType<typeof createSupabaseAnonClient>;
      service: ReturnType<typeof createAuthService>;
    }
  | undefined;

export type BrowserAuthContext = NonNullable<typeof authContext>;

type AuthContextResult =
  | { ok: true; data: BrowserAuthContext }
  | { ok: false; error: AuthServiceError };

export function getBrowserAuthContext(): AuthContextResult {
  if (authContext) {
    return { ok: true, data: authContext };
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    return {
      ok: false,
      error: {
        code: 'AUTH_ERROR',
        message:
          'Local Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.',
      },
    };
  }

  let url: URL;
  try {
    url = new URL(supabaseUrl);
  } catch {
    return {
      ok: false,
      error: { code: 'AUTH_ERROR', message: 'NEXT_PUBLIC_SUPABASE_URL must be a valid URL.' },
    };
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return {
      ok: false,
      error: {
        code: 'AUTH_ERROR',
        message: 'NEXT_PUBLIC_SUPABASE_URL must use HTTP or HTTPS.',
      },
    };
  }

  const client = createSupabaseAnonClient({ supabaseUrl: url.toString(), supabaseAnonKey });
  authContext = { client, service: createAuthService(client) };
  return { ok: true, data: authContext };
}
