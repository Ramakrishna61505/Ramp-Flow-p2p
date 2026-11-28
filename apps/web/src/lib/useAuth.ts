'use client';

import { useState, useEffect, useCallback } from 'react';

export interface AuthUser {
  walletName: string;
  displayName: string;
  phone: string;
  email: string;
  upiId: string;
  kycStatus: 'VERIFIED' | 'PENDING' | 'NOT_STARTED';
}

const STORAGE_KEY = 'crow_auth_user';

const DEFAULT_DEMO_USER: AuthUser = {
  walletName: 'crow_trader',
  displayName: 'Crow Trader',
  phone: '+91 98765 43210',
  email: 'trader@crowlink.in',
  upiId: 'crowlink@icici',
  kycStatus: 'VERIFIED',
};

export function useAuth() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);

  // Load auth state from localStorage on mount
  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed && parsed.walletName) {
          setUser(parsed);
          setIsAuthenticated(true);
        }
      }
    } catch (e) {
      console.error('Failed to parse stored auth user:', e);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const signIn = useCallback((identifier?: string) => {
    const handle = identifier?.trim() || 'crow_trader';
    const loggedUser: AuthUser = {
      ...DEFAULT_DEMO_USER,
      walletName: handle.replace(/^@/, ''),
      displayName: handle.replace(/^@/, '').toUpperCase(),
    };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(loggedUser));
      localStorage.removeItem('crow_account_status');
    } catch {}
    setUser(loggedUser);
    setIsAuthenticated(true);
    setIsAuthModalOpen(false);
    return loggedUser;
  }, []);

  const signUp = useCallback(
    (data: { walletName: string; phone?: string; email?: string; upiId?: string }) => {
      const newUser: AuthUser = {
        walletName: data.walletName.replace(/^@/, ''),
        displayName: data.walletName.replace(/^@/, '').toUpperCase(),
        phone: data.phone || '+91 98765 43210',
        email: data.email || `${data.walletName}@crowlink.in`,
        upiId: data.upiId || `${data.walletName}@upi`,
        kycStatus: 'VERIFIED',
      };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(newUser));
        localStorage.removeItem('crow_account_status');
      } catch {}
      setUser(newUser);
      setIsAuthenticated(true);
      setIsAuthModalOpen(false);
      return newUser;
    },
    [],
  );

  const signOut = useCallback(() => {
    try {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem('crow_account_status');
    } catch {}
    setUser(null);
    setIsAuthenticated(false);
  }, []);

  const openAuthModal = useCallback(() => {
    setIsAuthModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => {
    setIsAuthModalOpen(false);
  }, []);

  return {
    user,
    isAuthenticated,
    isLoading,
    isAuthModalOpen,
    signIn,
    signUp,
    signOut,
    openAuthModal,
    closeAuthModal,
  };
}
