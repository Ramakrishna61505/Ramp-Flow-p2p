'use client';

import React, { useState, useEffect, useCallback, Suspense, useTransition } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { LogOut, Moon, Sun, UserRound } from 'lucide-react';
import { RampFlowLogo } from '@/components/RampFlowLogo';
import { WidgetCard } from '@/components/WidgetCard';
import { OrdersCard } from '@/components/OrdersCard';
import { ProfileCard } from '@/components/ProfileCard';
import { WalletCard } from '@/components/WalletCard';
import { MarketplaceCard } from '@/components/MarketplaceCard';
import { TradeRoom } from '@/components/TradeRoom';
import { SkeletonCard } from '@/components/SkeletonCard';
import { NavigationProgress } from '@/components/NavigationProgress';
import { BottomNav, NavTab } from '@/components/BottomNav';
import { useAuth } from '@/lib/useAuth';
import { useTheme } from '@/lib/ThemeProvider';

const VALID_NAV_TABS: ReadonlySet<NavTab> = new Set([
  'trade',
  'market',
  'wallet',
  'orders',
  'profile',
  'buy',
  'sell',
  'trade-room',
]);

function MainAppContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, isAuthenticated, isLoading, signOut } = useAuth();
  const [isPending, startTransition] = useTransition();

  const rawMode = searchParams.get('mode');
  const modeParam: 'buy' | 'sell' = rawMode === 'sell' ? 'sell' : 'buy';
  const rawTab = searchParams.get('tab') as NavTab | null;
  const tabParam = rawTab && VALID_NAV_TABS.has(rawTab) ? rawTab : null;
  const rawAsset = searchParams.get('asset');
  const assetParam: 'ALL' | 'USDT' | 'USDC' =
    rawAsset === 'USDT' || rawAsset === 'USDC' ? rawAsset : 'ALL';
  const amountParam = searchParams.get('amount') || '';
  const orderIdParam = searchParams.get('orderId') || null;

  const [tradeMode, setTradeMode] = useState<'buy' | 'sell'>(modeParam);
  const [activeNavTab, setActiveNavTab] = useState<NavTab>(tabParam || 'trade');
  const [marketAsset, setMarketAsset] = useState<'ALL' | 'USDT' | 'USDC'>(assetParam);
  const [marketAmount, setMarketAmount] = useState<string>(amountParam);
  const [activeOrderId, setActiveOrderId] = useState<string | null>(orderIdParam);
  const { isDark, toggleTheme } = useTheme();
  const [isNavigating, setIsNavigating] = useState(false);
  const [signOutError, setSignOutError] = useState<string | null>(null);

  useEffect(() => {
    if (!isLoading && (!isAuthenticated || !user?.walletNameInitialized)) {
      const currentTarget =
        typeof window !== 'undefined'
          ? `${window.location.pathname}${window.location.search}`
          : '/app';
      router.replace(`/auth?redirect=${encodeURIComponent(currentTarget)}`);
    }
  }, [isAuthenticated, isLoading, router, user?.walletNameInitialized]);

  // Sync mode, tab, and active order if passed via query params (including reload)
  useEffect(() => {
    if (rawMode === 'buy' || rawMode === 'sell') {
      setTradeMode(rawMode);
    }
    if (tabParam) {
      setActiveNavTab(tabParam);
    }
    if (orderIdParam) {
      setActiveOrderId(orderIdParam);
    }
  }, [orderIdParam, rawMode, tabParam]);

  const syncUrlParams = useCallback(
    (next: {
      tab?: NavTab;
      mode?: 'buy' | 'sell';
      asset?: 'ALL' | 'USDT' | 'USDC';
      amount?: string;
      orderId?: string | null;
    }) => {
      if (typeof window === 'undefined') return;
      const params = new URLSearchParams(window.location.search);
      const nextTab = next.tab ?? activeNavTab;
      const nextMode = next.mode ?? tradeMode;
      const nextAsset = next.asset ?? marketAsset;
      const nextAmount = next.amount ?? marketAmount;
      const nextOrderId = next.orderId !== undefined ? next.orderId : activeOrderId;

      params.set('tab', nextTab);
      params.set('mode', nextMode);
      if (nextAsset && nextAsset !== 'ALL') {
        params.set('asset', nextAsset);
      } else {
        params.delete('asset');
      }
      if (nextAmount) {
        params.set('amount', nextAmount);
      } else {
        params.delete('amount');
      }
      if (nextTab === 'trade-room' && nextOrderId) {
        params.set('orderId', nextOrderId);
      } else {
        params.delete('orderId');
      }

      const query = params.toString();
      const target = query ? `${window.location.pathname}?${query}` : window.location.pathname;
      window.history.replaceState(null, '', target);
    },
    [activeNavTab, activeOrderId, marketAmount, marketAsset, tradeMode],
  );

  const handleTabSwitch = (
    tab: NavTab,
    overrides?: {
      mode?: 'buy' | 'sell';
      asset?: 'ALL' | 'USDT' | 'USDC';
      amount?: string;
      orderId?: string | null;
    },
  ) => {
    syncUrlParams({ tab, ...overrides });
    setIsNavigating(true);
    startTransition(() => {
      setActiveNavTab(tab);
      setTimeout(() => setIsNavigating(false), 200);
    });
  };

  const handleTradeModeChange = (nextMode: 'buy' | 'sell') => {
    setTradeMode(nextMode);
    syncUrlParams({ mode: nextMode });
  };

  const handleSignOut = async () => {
    setIsNavigating(true);
    setSignOutError(null);
    const result = await signOut();
    if (!result.ok) {
      setSignOutError(result.error.message);
      setIsNavigating(false);
      return;
    }
    router.push('/auth');
  };

  const renderActiveCard = () => {
    switch (activeNavTab) {
      case 'trade-room':
        if (isLoading || !isAuthenticated || !user?.walletNameInitialized) {
          return (
            <main className="min-h-screen flex items-center justify-center bg-[var(--bg-page)] text-[var(--text-main)]">
              <p role="status" className="text-sm text-[var(--surface-500)]">
                Checking your Supabase session…
              </p>
            </main>
          );
        }

        return (
          <TradeRoom
            orderId={activeOrderId}
            onBack={() => handleTabSwitch('orders')}
            onNavigateToWallet={() => handleTabSwitch('wallet')}
          />
        );
      case 'market':
        return (
          <MarketplaceCard
            showMenuIcon={false}
            showHeader={false}
            initialMode={tradeMode}
            onModeChange={(m) => handleTradeModeChange(m)}
            initialAsset={marketAsset}
            initialAmount={marketAmount}
            onNavigateToWallet={() => handleTabSwitch('wallet')}
            onOrderCreated={(createdOrderId) => {
              setActiveOrderId(createdOrderId);
              handleTabSwitch('trade-room', { orderId: createdOrderId });
            }}
          />
        );
      case 'wallet':
        return (
          <WalletCard
            showMenuIcon={false}
            showHeader={false}
            onTradeClick={() => handleTabSwitch('trade')}
            onNavigateToMarketplace={() => handleTabSwitch('market')}
          />
        );
      case 'orders':
        return (
          <OrdersCard
            showMenuIcon={false}
            showHeader={false}
            onNewTrade={() => handleTabSwitch('trade')}
            onOpenTradeRoom={(id) => {
              setActiveOrderId(id);
              handleTabSwitch('trade-room', { orderId: id });
            }}
          />
        );
      case 'profile':
        return <ProfileCard showMenuIcon={false} showHeader={false} />;
      case 'trade':
      case 'buy':
      case 'sell':
      default:
        return (
          <WidgetCard
            showMenuIcon={false}
            showHeader={false}
            currentMode={tradeMode}
            onModeChange={(m) => handleTradeModeChange(m)}
            onNavigateToOrders={() => handleTabSwitch('orders')}
            onNavigateToMarketplace={(params) => {
              const nextMode = params?.mode;
              const nextAsset = params?.asset as 'ALL' | 'USDT' | 'USDC' | undefined;
              const nextAmount = params?.amount;
              if (nextMode) setTradeMode(nextMode);
              if (nextAsset) setMarketAsset(nextAsset);
              if (nextAmount !== undefined) setMarketAmount(nextAmount);
              handleTabSwitch('market', {
                mode: nextMode,
                asset: nextAsset,
                amount: nextAmount,
              });
            }}
          />
        );
    }
  };

  return (
    <div className="min-h-screen w-full bg-[var(--bg-page)] text-[var(--text-main)] relative flex flex-col justify-start overflow-x-hidden selection:bg-emerald-500/30 selection:text-[var(--text-main)] transition-colors duration-300">
      {/* Background ambient lighting */}
      <div className="fixed inset-0 pointer-events-none ambient-glow z-0" />
      <div className="fixed inset-0 pointer-events-none ambient-grid z-0 opacity-40" />
      {signOutError && (
        <div
          role="alert"
          className="fixed top-20 left-1/2 z-50 -translate-x-1/2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-400"
        >
          {signOutError}
        </div>
      )}

      {/* Main App Top Navigation Bar */}
      <header className="sticky top-0 z-40 w-full backdrop-blur-xl bg-[var(--surface-100)] border-b border-[var(--card-border)] shadow-xs transition-colors">
        <div className="max-w-6xl mx-auto px-3 sm:px-6 h-15 sm:h-18 flex items-center justify-between gap-2 sm:gap-4 py-2">
          {/* Brand Logo & App Tag Box */}
          <Link
            href="/"
            className="flex items-center gap-2 sm:gap-3 p-1 rounded-2xl group shrink-0"
          >
            <RampFlowLogo size="sm" />
          </Link>

          {/* User Session & Status Actions */}
          <div className="flex items-center gap-1.5 sm:gap-3">
            {/* User Handle Pill */}
            {isAuthenticated && user ? (
              <div
                role="group"
                aria-label={`Signed in as @${user.walletName}`}
                className="flex items-center gap-2 rounded-full glass-pill pl-1 pr-3 py-1 text-xs font-semibold text-[var(--text-main)] shrink-0"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#10B981] text-white">
                  <UserRound className="h-4 w-4" aria-hidden="true" />
                </span>
                <span aria-hidden="true" className="hidden sm:inline max-w-[120px] truncate">
                  @{user.walletName}
                </span>
              </div>
            ) : (
              <Link
                href="/auth"
                className="px-3.5 py-1.5 rounded-full bg-[#10B981] hover:bg-[#059669] text-white text-xs font-semibold transition-colors shrink-0"
              >
                Sign In
              </Link>
            )}

            {/* Buy / Sell Mode Toggle */}
            {activeNavTab !== 'trade-room' && (
              <div className="flex items-center p-0.5 rounded-full glass-pill text-xs font-semibold shrink-0">
                <button
                  type="button"
                  onClick={() => handleTradeModeChange('buy')}
                  className={`px-3 py-1 rounded-full transition-all cursor-pointer ${
                    tradeMode === 'buy'
                      ? 'bg-[#10B981] text-white shadow-sm font-bold'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                  }`}
                >
                  Buy
                </button>
                <button
                  type="button"
                  onClick={() => handleTradeModeChange('sell')}
                  className={`px-3 py-1 rounded-full transition-all cursor-pointer ${
                    tradeMode === 'sell'
                      ? 'bg-rose-500 text-white shadow-sm font-bold'
                      : 'text-[var(--text-muted)] hover:text-rose-400'
                  }`}
                >
                  Sell
                </button>
              </div>
            )}

            {/* Theme Toggle */}
            <button
              type="button"
              onClick={(e) => toggleTheme(e)}
              className="w-9 h-9 rounded-full border border-[var(--card-border)] bg-[var(--surface-200)] text-[var(--text-muted)] hover:text-[var(--brand-text)] hover:border-[var(--card-border-hover)] flex items-center justify-center transition-all cursor-pointer"
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              aria-pressed={isDark}
            >
              {isDark ? (
                <Sun className="w-4 h-4 text-amber-300" />
              ) : (
                <Moon className="w-4 h-4 text-[var(--text-muted)]" />
              )}
            </button>

            {/* Sign Out */}
            {isAuthenticated && (
              <button
                type="button"
                onClick={handleSignOut}
                className="w-9 h-9 rounded-full border border-[var(--card-border)] bg-[var(--surface-200)] text-[var(--text-muted)] hover:text-rose-400 hover:border-rose-500/30 flex items-center justify-center transition-all cursor-pointer"
                title="Sign Out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Navigation and Transition Progress Indicator */}
      <NavigationProgress isLoading={isNavigating || isPending} />

      {/* Main Body */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-start px-2 sm:px-4 py-3 sm:py-8 w-full pb-32 md:pb-12">
        <div
          className={`w-full flex flex-col items-center space-y-4 transition-all duration-300 ${
            activeNavTab === 'trade-room' ? 'max-w-5xl' : 'max-w-md'
          }`}
        >
          {/* Segmented Navigation Bar: ONLY shown on desktop (hidden on mobile where BottomNav is active) */}
          {activeNavTab !== 'trade-room' && (
            <div className="hidden md:grid w-full p-1 rounded-full glass-card grid-cols-5 gap-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => handleTabSwitch('trade')}
                className={`py-2 rounded-full transition-all duration-200 ease-out flex items-center justify-center gap-1 cursor-pointer active:scale-[0.98] ${
                  activeNavTab === 'trade' || activeNavTab === 'buy' || activeNavTab === 'sell'
                    ? 'bg-[#10B981] text-white font-bold shadow-sm scale-[1.02]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                }`}
              >
                <span>Trade</span>
              </button>
              <button
                type="button"
                onClick={() => handleTabSwitch('market')}
                className={`py-2 rounded-full transition-all duration-200 ease-out flex items-center justify-center gap-1 cursor-pointer active:scale-[0.98] ${
                  activeNavTab === 'market'
                    ? 'bg-[#10B981] text-white font-bold shadow-sm scale-[1.02]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                }`}
              >
                <span>Market</span>
              </button>
              <button
                type="button"
                onClick={() => handleTabSwitch('wallet')}
                className={`py-2 rounded-full transition-all duration-200 ease-out flex items-center justify-center gap-1 cursor-pointer active:scale-[0.98] ${
                  activeNavTab === 'wallet'
                    ? 'bg-[#10B981] text-white font-bold shadow-sm scale-[1.02]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                }`}
              >
                <span>Wallet</span>
              </button>
              <button
                type="button"
                onClick={() => handleTabSwitch('orders')}
                className={`py-2 rounded-full transition-all duration-200 ease-out flex items-center justify-center gap-1 relative cursor-pointer active:scale-[0.98] ${
                  activeNavTab === 'orders'
                    ? 'bg-[#10B981] text-white font-bold shadow-sm scale-[1.02]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                }`}
              >
                <span>Orders</span>
                <span className="w-1.5 h-1.5 rounded-full bg-[#22C55E]" />
              </button>
              <button
                type="button"
                onClick={() => handleTabSwitch('profile')}
                className={`py-2 rounded-full transition-all duration-200 ease-out flex items-center justify-center gap-1 cursor-pointer active:scale-[0.98] ${
                  activeNavTab === 'profile'
                    ? 'bg-[#10B981] text-white font-bold shadow-sm scale-[1.02]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                }`}
              >
                <span>Profile</span>
              </button>
            </div>
          )}

          {/* Active Card Content with Suspense and Animated Transition */}
          <div className="w-full transition-all duration-300">
            {isNavigating ? (
              <SkeletonCard />
            ) : (
              <Suspense fallback={<SkeletonCard />}>{renderActiveCard()}</Suspense>
            )}
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="relative z-10 border-t border-[var(--card-border)] bg-[var(--surface-100)] py-4 text-center text-xs text-[var(--surface-500)]">
        <span>RAMP-FLOW · Direct UPI &amp; IMPS Settlement</span>
      </footer>

      {/* Mobile Bottom Navigation */}
      <BottomNav activeTab={activeNavTab} onTabChange={handleTabSwitch} />
    </div>
  );
}

export default function MainAppPage() {
  return (
    <Suspense fallback={<SkeletonCard />}>
      <MainAppContent />
    </Suspense>
  );
}
