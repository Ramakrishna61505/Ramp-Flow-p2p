'use client';

import { useEffect, useState, useCallback, useRef } from 'react';

export type AccountStatus = 'ACTIVE' | 'BLOCKED' | 'BANNED';

export interface AccountStatusData {
  walletName: string;
  accountStatus: AccountStatus;
  statusReason: string | null;
  isBlocked: boolean;
  isBanned: boolean;
  refresh: () => Promise<void>;
  toggleStatus: () => Promise<void>;
}

interface StatusState {
  accountStatus: AccountStatus;
  statusReason: string | null;
  lastFetched: number;
}

// Module-level cache & subscriber store (Industry standard SWR / deduplication pattern)
const statusCache = new Map<string, StatusState>();
const subscribers = new Map<string, Set<(state: StatusState) => void>>();
const inFlightRequests = new Map<string, Promise<StatusState | null>>();
const activeTimers = new Map<string, ReturnType<typeof setInterval>>();

// Cache TTL: 20 seconds. Prevents hammering the API when multiple components mount.
const CACHE_TTL_MS = 20000;
const POLL_INTERVAL_MS = 20000;

function getInitialState(walletName: string): StatusState {
  if (!walletName) {
    return { accountStatus: 'ACTIVE', statusReason: null, lastFetched: 0 };
  }
  const cached = statusCache.get(walletName);
  if (cached) return cached;

  if (typeof window !== 'undefined') {
    try {
      const stored = localStorage.getItem('crow_account_status');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed.status) {
          const s: StatusState = {
            accountStatus: parsed.status,
            statusReason: parsed.reason || null,
            lastFetched: Date.now(),
          };
          statusCache.set(walletName, s);
          return s;
        }
      }
    } catch {}
  }

  return { accountStatus: 'ACTIVE', statusReason: null, lastFetched: 0 };
}

function notifySubscribers(walletName: string, state: StatusState) {
  statusCache.set(walletName, state);
  const subs = subscribers.get(walletName);
  if (subs) {
    subs.forEach((cb) => cb(state));
  }
}

async function executeFetch(walletName: string, force = false): Promise<StatusState | null> {
  if (!walletName) {
    return { accountStatus: 'ACTIVE', statusReason: null, lastFetched: Date.now() };
  }

  const existing = statusCache.get(walletName);
  const now = Date.now();
  if (!force && existing && now - existing.lastFetched < CACHE_TTL_MS) {
    return existing;
  }

  // Deduplicate in-flight requests across all mounted components
  if (inFlightRequests.has(walletName)) {
    return inFlightRequests.get(walletName)!;
  }

  const fetchPromise = (async () => {
    try {
      const res = await fetch(`/api/account-status?wallet=${encodeURIComponent(walletName)}`, {
        cache: 'no-store',
      });
      if (res.ok) {
        const data = await res.json();
        const status = (data.accountStatus as AccountStatus) || 'ACTIVE';
        const reason = data.statusReason || null;
        const newState: StatusState = {
          accountStatus: status,
          statusReason: reason,
          lastFetched: Date.now(),
        };

        notifySubscribers(walletName, newState);

        try {
          if (status === 'ACTIVE') {
            localStorage.removeItem('crow_account_status');
          } else {
            localStorage.setItem('crow_account_status', JSON.stringify({ status, reason }));
          }
        } catch {}

        return newState;
      }
    } catch {
      // Fallback to local storage if API call fails
      try {
        const cached = localStorage.getItem('crow_account_status');
        if (cached) {
          const parsed = JSON.parse(cached);
          if (parsed.status) {
            const fallbackState: StatusState = {
              accountStatus: parsed.status,
              statusReason: parsed.reason || null,
              lastFetched: Date.now(),
            };
            notifySubscribers(walletName, fallbackState);
            return fallbackState;
          }
        }
      } catch {}
    } finally {
      inFlightRequests.delete(walletName);
    }
    return existing || null;
  })();

  inFlightRequests.set(walletName, fetchPromise);
  return fetchPromise;
}

function startGlobalPolling(walletName: string) {
  if (!walletName || activeTimers.has(walletName)) return;

  const timer = setInterval(() => {
    // Only poll when the tab is currently visible (saves battery, data & server resources)
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
      return;
    }
    void executeFetch(walletName, true);
  }, POLL_INTERVAL_MS);

  activeTimers.set(walletName, timer);
}

function stopGlobalPollingIfUnused(walletName: string) {
  const subs = subscribers.get(walletName);
  if (!subs || subs.size === 0) {
    const timer = activeTimers.get(walletName);
    if (timer) {
      clearInterval(timer);
      activeTimers.delete(walletName);
    }
  }
}

export function useAccountStatus(walletName: string = ''): AccountStatusData {
  const [state, setState] = useState<StatusState>(() => getInitialState(walletName));
  const walletRef = useRef(walletName);
  walletRef.current = walletName;

  useEffect(() => {
    if (!walletName) {
      setState({ accountStatus: 'ACTIVE', statusReason: null, lastFetched: 0 });
      return;
    }

    // Register subscriber
    if (!subscribers.has(walletName)) {
      subscribers.set(walletName, new Set());
    }
    const set = subscribers.get(walletName)!;
    const subscriber = (newState: StatusState) => {
      setState(newState);
    };
    set.add(subscriber);

    // Initial load / revalidate if cache is older than TTL
    void executeFetch(walletName);

    // Start single shared polling timer
    startGlobalPolling(walletName);

    // Revalidate on focus or when tab becomes visible
    const handleRevalidate = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        const cached = statusCache.get(walletName);
        if (!cached || Date.now() - cached.lastFetched > CACHE_TTL_MS) {
          void executeFetch(walletName, true);
        }
      }
    };

    // Cross-tab synchronization
    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'crow_account_status') {
        if (e.newValue) {
          try {
            const parsed = JSON.parse(e.newValue);
            notifySubscribers(walletName, {
              accountStatus: parsed.status || 'ACTIVE',
              statusReason: parsed.reason || null,
              lastFetched: Date.now(),
            });
          } catch {}
        } else {
          notifySubscribers(walletName, {
            accountStatus: 'ACTIVE',
            statusReason: null,
            lastFetched: Date.now(),
          });
        }
      }
    };

    window.addEventListener('focus', handleRevalidate);
    document.addEventListener('visibilitychange', handleRevalidate);
    window.addEventListener('storage', handleStorage);

    return () => {
      set.delete(subscriber);
      if (set.size === 0) {
        subscribers.delete(walletName);
        stopGlobalPollingIfUnused(walletName);
      }
      window.removeEventListener('focus', handleRevalidate);
      document.removeEventListener('visibilitychange', handleRevalidate);
      window.removeEventListener('storage', handleStorage);
    };
  }, [walletName]);

  const refresh = useCallback(async () => {
    if (!walletRef.current) return;
    await executeFetch(walletRef.current, true);
  }, []);

  const toggleStatus = useCallback(async () => {
    const currentWallet = walletRef.current;
    if (!currentWallet) return;

    const nextStatus: AccountStatus = state.accountStatus === 'ACTIVE' ? 'BLOCKED' : 'ACTIVE';
    const nextReason = nextStatus === 'BLOCKED' ? 'Admin velocity check' : null;

    try {
      const res = await fetch('/api/account-status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          walletName: currentWallet,
          accountStatus: nextStatus,
          statusReason: nextReason,
        }),
      });

      if (res.ok) {
        const updated: StatusState = {
          accountStatus: nextStatus,
          statusReason: nextReason,
          lastFetched: Date.now(),
        };
        notifySubscribers(currentWallet, updated);

        try {
          if (nextStatus === 'ACTIVE') {
            localStorage.removeItem('crow_account_status');
          } else {
            localStorage.setItem(
              'crow_account_status',
              JSON.stringify({ status: nextStatus, reason: nextReason }),
            );
          }
        } catch {}
      }
    } catch (err) {
      console.error('Failed to toggle account status', err);
    }
  }, [state.accountStatus]);

  const isBlocked = state.accountStatus === 'BLOCKED' || state.accountStatus === 'BANNED';
  const isBanned = state.accountStatus === 'BANNED';

  return {
    walletName,
    accountStatus: state.accountStatus,
    statusReason: state.statusReason,
    isBlocked,
    isBanned,
    refresh,
    toggleStatus,
  };
}
