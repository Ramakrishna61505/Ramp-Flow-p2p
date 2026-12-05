import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { createSupabaseEphemeralClient } from '@ramp-flow/api';
import type { AdminRole } from '@ramp-flow/types';
import { parseAdminRole } from '../admin-access';
import { AdminNavigationLoader } from './AdminNavigationLoader';
import { AdminThemeToggle } from '../lib/AdminThemeProvider';

type AdminClient = ReturnType<typeof createSupabaseEphemeralClient>;
type AuthScreen = 'loading' | 'password' | 'invite-password' | 'challenge' | 'enroll';

export interface AdminAuthSession {
  client: AdminClient;
  email: string;
  userId: string;
  role: AdminRole;
  mfaVerified: true;
  onSignOut: () => Promise<void>;
}

interface AdminAuthGateProps {
  children: (session: AdminAuthSession) => ReactNode;
}

interface ClientSetup {
  client: AdminClient | null;
  error: string | null;
}

const initialSetup: ClientSetup = (() => {
  try {
    return {
      client: createSupabaseEphemeralClient({
        supabaseUrl: import.meta.env.VITE_SUPABASE_URL ?? '',
        supabaseAnonKey: import.meta.env.VITE_SUPABASE_ANON_KEY ?? '',
      }),
      error: null,
    };
  } catch {
    return {
      client: null,
      error: 'Admin sign-in is unavailable. Configure the Supabase URL and public anon key.',
    };
  }
})();

export function AdminAuthGate({ children }: AdminAuthGateProps) {
  const [setup] = useState(initialSetup);
  const [screen, setScreen] = useState<AuthScreen>(setup.client ? 'loading' : 'password');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [verificationCode, setVerificationCode] = useState('');
  const [factorId, setFactorId] = useState('');
  const [qrCode, setQrCode] = useState('');
  const [secret, setSecret] = useState('');
  const [session, setSession] = useState<AdminAuthSession | null>(null);
  const [errorMessage, setErrorMessage] = useState(setup.error);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const clearAdminSession = useCallback(
    async (message: string) => {
      const error = setup.client
        ? (await setup.client.auth.signOut({ scope: 'local' })).error
        : null;
      setSession(null);
      setErrorMessage(
        error ? `${message} The local session could not be cleared; close this tab.` : message,
      );
      setScreen('password');
    },
    [setup.client],
  );

  const handleSignOut = useCallback(async () => {
    if (!setup.client) return;
    const { error } = await setup.client.auth.signOut({ scope: 'global' });
    if (error) {
      setErrorMessage('Sign-out failed. Close this tab to end the admin session.');
      return;
    }
    setSession(null);
    setVerificationCode('');
    setErrorMessage(null);
    setScreen('password');
  }, [setup.client]);

  const finishMfa = useCallback(async () => {
    if (!setup.client) return;

    const { data: assurance, error: assuranceError } =
      await setup.client.auth.mfa.getAuthenticatorAssuranceLevel();
    if (assuranceError || assurance.currentLevel !== 'aal2') {
      await clearAdminSession('MFA verification was not completed.');
      return;
    }

    const { data: membership, error: membershipError } =
      await setup.client.rpc('admin_get_my_membership');
    const role = membershipError ? null : parseAdminRole(membership);
    if (!role) {
      await clearAdminSession('Admin access is no longer enabled for this account.');
      return;
    }

    const { data: userData, error: userError } = await setup.client.auth.getUser();
    if (userError || !userData.user?.email) {
      await clearAdminSession('Unable to verify the admin account.');
      return;
    }

    setErrorMessage(null);
    setSession({
      client: setup.client,
      email: userData.user.email,
      userId: userData.user.id,
      role,
      mfaVerified: true,
      onSignOut: handleSignOut,
    });
  }, [clearAdminSession, handleSignOut, setup.client]);

  const beginMfa = useCallback(
    async (userEmail: string) => {
      if (!setup.client) return;
      setEmail(userEmail);

      const { data: membership, error: membershipError } =
        await setup.client.rpc('admin_get_my_membership');
      if (membershipError || !parseAdminRole(membership)) {
        await clearAdminSession('Admin access is not enabled for this account.');
        return;
      }

      const { data: factors, error: factorsError } = await setup.client.auth.mfa.listFactors();
      if (factorsError) {
        await clearAdminSession('Unable to load the required authenticator factor.');
        return;
      }

      const verifiedFactor = factors.totp.find((factor) => factor.status === 'verified');
      if (verifiedFactor) {
        setFactorId(verifiedFactor.id);
        setScreen('challenge');
        return;
      }

      for (const factor of factors.totp.filter((candidate) => candidate.status !== 'verified')) {
        const { error } = await setup.client.auth.mfa.unenroll({ factorId: factor.id });
        if (error) {
          await clearAdminSession(
            'Unable to restart authenticator setup. Contact an administrator.',
          );
          return;
        }
      }

      const { data: enrolled, error: enrollError } = await setup.client.auth.mfa.enroll({
        factorType: 'totp',
        friendlyName: 'RAMP-FLOW Admin',
      });
      if (
        enrollError ||
        !enrolled.totp ||
        !enrolled.totp.qr_code.startsWith('data:image/svg+xml')
      ) {
        await clearAdminSession(
          'Authenticator setup is unavailable. Enable TOTP in Supabase Auth.',
        );
        return;
      }

      setFactorId(enrolled.id);
      setQrCode(enrolled.totp.qr_code);
      setSecret(enrolled.totp.secret);
      setScreen('enroll');
    },
    [clearAdminSession, setup.client],
  );

  useEffect(() => {
    let active = true;
    if (!setup.client) return;

    void setup.client.auth
      .getSession()
      .then(async ({ data, error }) => {
        if (!active) return;
        if (error) {
          setErrorMessage('Unable to initialize admin sign-in.');
          setScreen('password');
          return;
        }

        const inviteFlow = new URLSearchParams(window.location.hash.slice(1)).get('type');
        if (inviteFlow === 'invite' || inviteFlow === 'recovery') {
          if (!data.session) {
            setErrorMessage('This invitation link is invalid or has expired.');
            setScreen('password');
            return;
          }
          setEmail(data.session.user.email ?? '');
          setScreen('invite-password');
          return;
        }

        if (!data.session) {
          setScreen('password');
          return;
        }

        await beginMfa(data.session.user.email ?? '');
      })
      .catch(() => {
        if (!active) return;
        setErrorMessage('Unable to initialize admin sign-in.');
        setScreen('password');
      });
    return () => {
      active = false;
    };
  }, [beginMfa, setup.client]);

  async function handlePasswordSignIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!setup.client) return;
    setIsSubmitting(true);
    setErrorMessage(null);

    const { data, error } = await setup.client.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    setPassword('');
    if (error || !data.session) {
      setErrorMessage('Sign-in failed. Check your credentials and admin access.');
      setIsSubmitting(false);
      return;
    }

    await beginMfa(data.user.email ?? email);
    setIsSubmitting(false);
  }

  async function handleInvitePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!setup.client) return;
    if (newPassword.length < 12) {
      setErrorMessage('Use a password with at least 12 characters.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);
    const { error } = await setup.client.auth.updateUser({ password: newPassword });
    setNewPassword('');
    if (error) {
      setErrorMessage('Unable to set the password. Request a new invitation from a Super Admin.');
      setIsSubmitting(false);
      return;
    }

    const { error: signOutError } = await setup.client.auth.signOut({ scope: 'local' });
    if (signOutError) {
      setErrorMessage(
        'Password was set, but the invitation session could not be cleared. Close this tab.',
      );
      setIsSubmitting(false);
      return;
    }
    window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
    setErrorMessage('Password set. Sign in to enroll your authenticator.');
    setScreen('password');
    setIsSubmitting(false);
  }

  async function handleMfaVerification(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!setup.client || !factorId) return;
    setIsSubmitting(true);
    setErrorMessage(null);

    const { error } = await setup.client.auth.mfa.challengeAndVerify({
      factorId,
      code: verificationCode.trim(),
    });
    setVerificationCode('');
    if (error) {
      setErrorMessage('Authenticator code was not accepted. Try the current six-digit code.');
      setIsSubmitting(false);
      return;
    }

    await finishMfa();
    setIsSubmitting(false);
  }

  if (session) return children(session);

  if (screen === 'loading') {
    return <AdminNavigationLoader variant="fullscreen" label="Checking admin session" />;
  }

  return (
    <main className="admin-auth">
      <section className="admin-auth__card">
        <div className="admin-auth__top">
          <div className="admin-auth__brand">
            RAMP-FLOW Admin
          </div>
          <AdminThemeToggle />
        </div>
        <h1>
          {screen === 'invite-password'
            ? 'Set your password'
            : screen === 'challenge'
              ? 'Verify your identity'
              : screen === 'enroll'
                ? 'Secure your account'
                : 'Admin sign in'}
        </h1>
        <p className="admin-auth__description">
          {screen === 'invite-password'
            ? 'Choose a password to activate your invited admin account.'
            : screen === 'challenge'
              ? 'Enter the current code from your authenticator app.'
              : screen === 'enroll'
                ? 'Scan the QR code with an authenticator app, then enter its six-digit code.'
                : 'Sign in with your admin email and password. Authenticator verification is required.'}
        </p>

        {errorMessage && (
          <div className="admin-auth__error" role="alert">
            {errorMessage}
          </div>
        )}

        {screen === 'password' && (
          <form className="admin-auth__form" onSubmit={handlePasswordSignIn}>
            <label>
              Admin email
              <input
                autoComplete="username"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
            </label>
            <label>
              Password
              <input
                autoComplete="current-password"
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
            </label>
            <button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Signing in…' : 'Continue'}
            </button>
          </form>
        )}

        {screen === 'invite-password' && (
          <form className="admin-auth__form" onSubmit={handleInvitePassword}>
            <label>
              New password
              <input
                autoComplete="new-password"
                type="password"
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                minLength={12}
                required
              />
            </label>
            <button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Saving…' : 'Set password'}
            </button>
          </form>
        )}

        {(screen === 'challenge' || screen === 'enroll') && (
          <form className="admin-auth__form" onSubmit={handleMfaVerification}>
            {screen === 'enroll' && qrCode && (
              <div className="admin-auth__totp">
                <img src={qrCode} alt="TOTP enrollment QR code" />
                <p>Can’t scan it? Enter this setup key manually:</p>
                <code>{secret}</code>
              </div>
            )}
            <label>
              Six-digit authenticator code
              <input
                autoComplete="one-time-code"
                inputMode="numeric"
                pattern="[0-9]{6}"
                maxLength={6}
                value={verificationCode}
                onChange={(event) => setVerificationCode(event.target.value.replace(/\D/g, ''))}
                required
              />
            </label>
            <button type="submit" disabled={isSubmitting || verificationCode.length !== 6}>
              {isSubmitting ? 'Verifying…' : 'Verify and continue'}
            </button>
          </form>
        )}
      </section>
    </main>
  );
}
