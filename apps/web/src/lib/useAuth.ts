'use client';

import { useState, useEffect, useCallback } from 'react';
import type { UserProfile } from '@ramp-flow/types';
import type { AuthResult } from '@ramp-flow/api';
import { getBrowserAuthContext, type BrowserAuthContext } from './authClient';

export interface AuthUser {
  id: string;
  walletName: string;
  walletNameInitialized: boolean;
  displayName: string;
  phone: string | null;
  email: string;
  upiId: string | null;
  kycStatus: UserProfile['kycStatus'];
}

export function mapProfileToAuthUser(profile: UserProfile, email: string): AuthUser {
  return {
    id: profile.id,
    walletName: profile.walletName,
    walletNameInitialized: profile.walletNameInitialized,
    displayName: profile.displayName ?? profile.walletName,
    phone: null,
    email,
    upiId: null,
    kycStatus: profile.kycStatus,
  };
}

function authError(message: string): AuthResult<never> {
  return { ok: false, error: { code: 'AUTH_ERROR', message } };
}

async function loadProfile(
  service: BrowserAuthContext['service'],
  email: string,
): Promise<AuthResult<AuthUser>> {
  if (!email) {
    return authError('The authenticated Supabase user does not have an email address.');
  }
  const result = await service.getMyProfile();
  if (!result.ok) {
    return result;
  }
  return { ok: true, data: mapProfileToAuthUser(result.data, email) };
}

export function useAuth() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [authErrorMessage, setAuthErrorMessage] = useState<string | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);

  useEffect(() => {
    let active = true;
    let authVersion = 0;
    const contextResult = getBrowserAuthContext();

    if (!contextResult.ok) {
      setAuthErrorMessage(contextResult.error.message);
      setIsLoading(false);
      return;
    }

    const { client, service } = contextResult.data;

    const syncProfile = async (email: string, version: number) => {
      try {
        const result = await loadProfile(service, email);
        if (!active || version !== authVersion) return;

        if (!result.ok) {
          setUser(null);
          setIsAuthenticated(false);
          setAuthErrorMessage(result.error.message);
          if (
            result.error.code === 'ACCOUNT_BANNED' ||
            result.error.code === 'ACCOUNT_CLOSED' ||
            result.error.code === 'ACCOUNT_NOT_ACTIVE'
          ) {
            const { error } = await client.auth.signOut();
            if (error && active) {
              setAuthErrorMessage(`${result.error.message} Sign-out failed: ${error.message}`);
            }
          }
          return;
        }

        setUser(result.data);
        setIsAuthenticated(true);
        setAuthErrorMessage(null);
      } catch (error: unknown) {
        if (!active || version !== authVersion) return;
        setUser(null);
        setIsAuthenticated(false);
        setAuthErrorMessage(
          error instanceof Error ? error.message : 'Unable to load the Supabase profile.',
        );
      }
    };

    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT' || !session) {
        authVersion += 1;
        setUser(null);
        setIsAuthenticated(false);
        setIsLoading(false);
        if (event === 'SIGNED_OUT') setAuthErrorMessage(null);
        return;
      }
      if (event !== 'INITIAL_SESSION') {
        authVersion += 1;
        const version = authVersion;
        window.setTimeout(() => {
          void syncProfile(session.user.email ?? '', version);
        }, 0);
      }
    });

    void client.auth
      .getSession()
      .then(({ data, error }) => {
        if (!active) return;
        if (error) {
          authVersion += 1;
          setAuthErrorMessage(error.message);
          setUser(null);
          setIsAuthenticated(false);
        } else if (data.session) {
          return syncProfile(data.session.user.email ?? '', authVersion);
        } else {
          authVersion += 1;
          setUser(null);
          setIsAuthenticated(false);
          setAuthErrorMessage(null);
        }
      })
      .catch((error: unknown) => {
        if (!active) return;
        setAuthErrorMessage(
          error instanceof Error ? error.message : 'Unable to load the Supabase session.',
        );
        setUser(null);
        setIsAuthenticated(false);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const sendEmailOtp = useCallback(
    (email: string, shouldCreateUser = false) => {
      const contextResult = getBrowserAuthContext();
      if (!contextResult.ok) {
        setAuthErrorMessage(contextResult.error.message);
        return Promise.resolve(authError(contextResult.error.message));
      }
      return contextResult.data.service.sendEmailOtp(email, shouldCreateUser);
    },
    [],
  );

  const verifyEmailOtp = useCallback(async (email: string, token: string) => {
    const contextResult = getBrowserAuthContext();
    if (!contextResult.ok) {
      setAuthErrorMessage(contextResult.error.message);
      return authError(contextResult.error.message);
    }

    const { client, service } = contextResult.data;
    const verification = await service.verifyEmailOtp(email, token);
    if (!verification.ok) {
      setAuthErrorMessage(verification.error.message);
      return verification;
    }

    const profileResult = await loadProfile(service, email.trim().toLowerCase());
    if (!profileResult.ok) {
      setAuthErrorMessage(profileResult.error.message);
      const { error } = await client.auth.signOut();
      if (error) {
        setAuthErrorMessage(
          `${profileResult.error.message} Unable to clear the restricted session: ${error.message}`,
        );
      }
      return profileResult;
    }

    const sessionResult = await service.registerSession('Web browser', 'web');
    if (!sessionResult.ok) {
      setAuthErrorMessage(sessionResult.error.message);
      const { error } = await client.auth.signOut();
      if (error) {
        setAuthErrorMessage(
          `${sessionResult.error.message} Unable to clear the session: ${error.message}`,
        );
      }
      return sessionResult;
    }

    setUser(profileResult.data);
    setIsAuthenticated(true);
    setAuthErrorMessage(null);
    setIsAuthModalOpen(false);
    return profileResult;
  }, []);

  const claimWalletName = useCallback(async (walletName: string) => {
    const contextResult = getBrowserAuthContext();
    if (!contextResult.ok) {
      setAuthErrorMessage(contextResult.error.message);
      return authError(contextResult.error.message);
    }

    const result = await contextResult.data.service.claimWalletName(walletName);
    if (!result.ok) {
      setAuthErrorMessage(result.error.message);
      return result;
    }

    const { data, error } = await contextResult.data.client.auth.getUser();
    if (error || !data.user?.email) {
      const message = error?.message ?? 'Authenticated user email is unavailable.';
      setAuthErrorMessage(message);
      return authError(message);
    }

    const mappedUser = mapProfileToAuthUser(result.data, data.user.email);
    setUser(mappedUser);
    setIsAuthenticated(true);
    setAuthErrorMessage(null);
    setIsAuthModalOpen(false);
    return { ok: true as const, data: mappedUser };
  }, []);

  const signOut = useCallback(async () => {
    const contextResult = getBrowserAuthContext();
    if (!contextResult.ok) {
      setAuthErrorMessage(contextResult.error.message);
      return authError(contextResult.error.message);
    }

    const result = await contextResult.data.service.signOut();
    if (!result.ok) {
      setAuthErrorMessage(result.error.message);
      return result;
    }

    setUser(null);
    setIsAuthenticated(false);
    setAuthErrorMessage(null);
    return result;
  }, []);

  const openAuthModal = useCallback(() => setIsAuthModalOpen(true), []);
  const closeAuthModal = useCallback(() => setIsAuthModalOpen(false), []);

  return {
    user,
    isAuthenticated,
    isLoading,
    authErrorMessage,
    isAuthModalOpen,
    sendEmailOtp,
    verifyEmailOtp,
    claimWalletName,
    signOut,
    openAuthModal,
    closeAuthModal,
  };
}
