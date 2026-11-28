'use client';

import React, { useState, useEffect, Suspense, useTransition } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { LogOut, Sun, Moon, ShieldCheck } from 'lucide-react';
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

function MainAppContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, isAuthenticated, signOut } = useAuth();
  const [isPending, startTransition] = useTransition();

  const modeParam = (searchParams.get('mode') as 'buy' | 'sell') || 'buy';
  const tabParam = (searchParams.get('tab') as NavTab) || null;
  const assetParam = (searchParams.get('asset') as 'USDT' | 'USDC') || 'ALL';
  const amountParam = searchParams.get('amount') || '';

  const [tradeMode, setTradeMode] = useState<'buy' | 'sell'>(modeParam);
  const [activeNavTab, setActiveNavTab] = useState<NavTab>(tabParam || 'trade');
  const [marketAsset, setMarketAsset] = useState<'ALL' | 'USDT' | 'USDC'>(assetParam);
  const [marketAmount, setMarketAmount] = useState<string>(amountParam);
  const [activeOrderId, setActiveOrderId] = useState<string | null>(
    searchParams.get('orderId') || null,
  );
  const [isDark, setIsDark] = useState(true);
  const [isNavigating, setIsNavigating] = useState(false);

  // Sync mode and tab if passed via query params
  useEffect(() => {
    if (modeParam && (modeParam === 'buy' || modeParam === 'sell')) {
      setTradeMode(modeParam);
    }
    if (tabParam) {
      setActiveNavTab(tabParam);
    }
  }, [modeParam, tabParam]);

  const toggleTheme = () => {
    const next = !isDark;
    setIsDark(next);
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('dark', next);
    }
  };

  const handleTabSwitch = (tab: NavTab) => {
    setIsNavigating(true);
    startTransition(() => {
      setActiveNavTab(tab);
      setTimeout(() => setIsNavigating(false), 200);
    });
  };

  const handleSignOut = () => {
    setIsNavigating(true);
    signOut();
    router.push('/auth');
  };

  const renderActiveCard = () => {
    switch (activeNavTab) {
      case 'trade-room':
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
            onModeChange={(m) => setTradeMode(m)}
            initialAsset={marketAsset}
            initialAmount={marketAmount}
            onNavigateToWallet={() => handleTabSwitch('wallet')}
            onOrderCreated={(createdOrderId) => {
              setActiveOrderId(createdOrderId);
              handleTabSwitch('trade-room');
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
              handleTabSwitch('trade-room');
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
            onModeChange={(m) => setTradeMode(m)}
            onNavigateToOrders={() => handleTabSwitch('orders')}
            onNavigateToMarketplace={(params) => {
              if (params?.mode) setTradeMode(params.mode);
              if (params?.asset) setMarketAsset(params.asset as 'ALL' | 'USDT' | 'USDC');
              if (params?.amount) setMarketAmount(params.amount);
              handleTabSwitch('market');
            }}
          />
        );
    }
  };

  return (
    <div className="min-h-screen w-full bg-[var(--bg-page)] text-[var(--text-main)] relative flex flex-col justify-start overflow-x-hidden selection:bg-emerald-500 selection:text-white transition-colors duration-300">
      {/* Background ambient lighting */}
      <div className="fixed inset-0 pointer-events-none ambient-glow z-0" />
      <div className="fixed inset-0 pointer-events-none ambient-grid z-0 opacity-40" />
      <div className="fixed -top-40 left-1/3 w-[500px] h-[500px] rounded-full bg-emerald-500/10 blur-[130px] pointer-events-none z-0" />

      {/* Main App Top Navigation Bar */}
      <header className="sticky top-0 z-40 w-full backdrop-blur-xl bg-[var(--surface-100)]/90 border-b border-[var(--card-border)] shadow-xs transition-colors">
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
            {/* User Handle Pill (Hidden on tiny screens to avoid overflow) */}
            {isAuthenticated && user ? (
              <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-xl bg-[var(--surface-200)] border border-[var(--card-border)] text-xs font-bold text-[var(--text-main)] shadow-xs shrink-0">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span>@{user.walletName}</span>
              </div>
            ) : (
              <Link
                href="/auth"
                className="px-3 py-1 sm:px-3.5 sm:py-1.5 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-xs font-bold shadow-xs transition-colors shrink-0"
              >
                Sign In
              </Link>
            )}

            {/* Buy / Sell Mode Toggle near Sun icon: hidden when in Trade Room */}
            {activeNavTab !== 'trade-room' && (
              <div
                className={`flex items-center p-0.5 rounded-xl bg-[var(--surface-200)] border text-[11px] sm:text-xs font-bold shadow-xs transition-colors shrink-0 ${
                  tradeMode === 'buy' ? 'border-emerald-500/40' : 'border-rose-500/40'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setTradeMode('buy')}
                  className={`px-2 py-0.5 sm:px-3 sm:py-1 rounded-lg transition-all cursor-pointer ${
                    tradeMode === 'buy'
                      ? 'bg-emerald-500 text-white shadow-xs font-extrabold'
                      : 'text-[var(--surface-500)] hover:text-emerald-500'
                  }`}
                >
                  Buy
                </button>
                <button
                  type="button"
                  onClick={() => setTradeMode('sell')}
                  className={`px-2 py-0.5 sm:px-3 sm:py-1 rounded-lg transition-all cursor-pointer ${
                    tradeMode === 'sell'
                      ? 'bg-rose-500 text-white shadow-xs font-extrabold'
                      : 'text-[var(--surface-500)] hover:text-rose-500'
                  }`}
                >
                  Sell
                </button>
              </div>
            )}

            {/* Theme Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              className="p-1.5 sm:p-2 rounded-xl bg-[var(--surface-200)] hover:bg-[var(--surface-300)] border border-[var(--card-border)] text-[var(--surface-600)] hover:text-[var(--text-main)] shadow-xs transition-colors focus:outline-none cursor-pointer shrink-0"
              aria-label="Toggle Theme"
            >
              {isDark ? (
                <Sun className="w-4 h-4 sm:w-4.5 sm:h-4.5 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 sm:w-4.5 sm:h-4.5 text-slate-700" />
              )}
            </button>

            {/* Sign Out */}
            {isAuthenticated && (
              <button
                type="button"
                onClick={handleSignOut}
                className="p-1.5 sm:p-2 rounded-xl bg-[var(--surface-200)]/70 hover:bg-rose-500/15 border border-[var(--card-border)] hover:border-rose-500/30 text-[var(--surface-500)] hover:text-rose-400 shadow-xs transition-colors focus:outline-none cursor-pointer shrink-0"
                title="Sign Out"
              >
                <LogOut className="w-4 h-4 sm:w-4.5 sm:h-4.5" />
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
            <div className="hidden md:grid w-full p-1 rounded-2xl bg-[var(--surface-100)] border border-[var(--card-border)] shadow-md grid-cols-5 gap-1 text-xs font-bold">
              <button
                type="button"
                onClick={() => handleTabSwitch('trade')}
                className={`py-2.5 rounded-xl transition-all duration-200 ease-out flex items-center justify-center gap-1 cursor-pointer active:scale-[0.98] ${
                  activeNavTab === 'trade' || activeNavTab === 'buy' || activeNavTab === 'sell'
                    ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/25 scale-[1.02]'
                    : 'text-[var(--surface-500)] hover:text-emerald-400 hover:bg-emerald-500/10 hover:scale-[1.02]'
                }`}
              >
                <span>Trade</span>
              </button>
              <button
                type="button"
                onClick={() => handleTabSwitch('market')}
                className={`py-2.5 rounded-xl transition-all duration-200 ease-out flex items-center justify-center gap-1 cursor-pointer active:scale-[0.98] ${
                  activeNavTab === 'market'
                    ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/25 scale-[1.02]'
                    : 'text-[var(--surface-500)] hover:text-emerald-400 hover:bg-emerald-500/10 hover:scale-[1.02]'
                }`}
              >
                <span>Market</span>
              </button>
              <button
                type="button"
                onClick={() => handleTabSwitch('wallet')}
                className={`py-2.5 rounded-xl transition-all duration-200 ease-out flex items-center justify-center gap-1 cursor-pointer active:scale-[0.98] ${
                  activeNavTab === 'wallet'
                    ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/25 scale-[1.02]'
                    : 'text-[var(--surface-500)] hover:text-emerald-400 hover:bg-emerald-500/10 hover:scale-[1.02]'
                }`}
              >
                <span>Wallet</span>
              </button>
              <button
                type="button"
                onClick={() => handleTabSwitch('orders')}
                className={`py-2.5 rounded-xl transition-all duration-200 ease-out flex items-center justify-center gap-1 relative cursor-pointer active:scale-[0.98] ${
                  activeNavTab === 'orders'
                    ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/25 scale-[1.02]'
                    : 'text-[var(--surface-500)] hover:text-emerald-400 hover:bg-emerald-500/10 hover:scale-[1.02]'
                }`}
              >
                <span>Orders</span>
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              </button>
              <button
                type="button"
                onClick={() => handleTabSwitch('profile')}
                className={`py-2.5 rounded-xl transition-all duration-200 ease-out flex items-center justify-center gap-1 cursor-pointer active:scale-[0.98] ${
                  activeNavTab === 'profile'
                    ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/25 scale-[1.02]'
                    : 'text-[var(--surface-500)] hover:text-emerald-400 hover:bg-emerald-500/10 hover:scale-[1.02]'
                }`}
              >
                <span>Profile</span>
              </button>
            </div>
          )}

          {/* Active Card Content with Suspense and Animated Transition */}
          <div className="w-full shadow-2xl rounded-3xl overflow-hidden transition-all duration-300">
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
        <div className="flex items-center justify-center gap-2">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
          <span>Double-Entry Custody Protected · Direct UPI & IMPS Rails (India)</span>
        </div>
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
