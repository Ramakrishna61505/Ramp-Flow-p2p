'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { RampFlowLogo } from '@/components/RampFlowLogo';
import {
  Zap,
  ShieldCheck,
  ArrowRight,
  Lock,
  Landmark,
  Sun,
  Moon,
  Sparkles,
  Coins,
  ShieldAlert,
  LogOut,
} from 'lucide-react';
import { WidgetCard } from '@/components/WidgetCard';
import { SkeletonCard } from '@/components/SkeletonCard';
import { NavigationProgress } from '@/components/NavigationProgress';
import { AuthModal } from '@/components/AuthModal';
import { useAuth } from '@/lib/useAuth';
import { ShinyText, SpotlightCard } from '@/components/reactbits';

const NAV_SECTIONS = [
  { id: 'trade', label: 'Trade Crypto' },
  { id: 'features', label: 'Why RAMP-FLOW' },
  { id: 'how-it-works', label: 'How It Works' },
  { id: 'supported-chains', label: 'Supported Chains' },
  { id: 'security', label: 'Compliance & Safety' },
] as const;

export default function Home() {
  const [isDark, setIsDark] = useState(true);
  const [activeSection, setActiveSection] = useState<string>('trade');
  const { user, isAuthenticated, signOut, isAuthModalOpen, closeAuthModal } = useAuth();

  // Scrollspy to automatically synchronize active section with green box
  useEffect(() => {
    const sectionIds = ['trade', 'features', 'how-it-works', 'supported-chains', 'security'];

    const handleScroll = () => {
      const scrollY = window.scrollY;
      const navOffset = 140;

      for (let i = sectionIds.length - 1; i >= 0; i--) {
        const id = sectionIds[i];
        const el = document.getElementById(id);
        if (el) {
          const top = el.offsetTop - navOffset;
          if (scrollY >= top) {
            setActiveSection(id);
            break;
          }
        }
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    if (typeof window !== 'undefined' && window.location.hash) {
      const initialId = window.location.hash.replace('#', '');
      if (sectionIds.includes(initialId)) {
        setActiveSection(initialId);
      }
    }
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const handleNavClick = (e: React.MouseEvent<HTMLAnchorElement>, id: string) => {
    e.preventDefault();
    setActiveSection(id);
    const element = document.getElementById(id);
    if (element) {
      const navHeight = 70;
      const elementPosition = element.getBoundingClientRect().top + window.pageYOffset;
      const offsetPosition = elementPosition - navHeight;
      window.scrollTo({
        top: offsetPosition,
        behavior: 'smooth',
      });
      window.history.pushState(null, '', `#${id}`);
    }
  };

  // Theme toggle
  const toggleTheme = () => {
    const next = !isDark;
    setIsDark(next);
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('dark', next);
    }
  };

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.classList.add('dark');
    }
  }, []);

  return (
    <div className="min-h-screen w-full bg-[var(--bg-page)] text-[var(--text-main)] relative flex flex-col justify-between overflow-x-hidden selection:bg-emerald-500 selection:text-white transition-colors duration-300">
      <NavigationProgress />
      {/* Ambient background glows */}
      <div className="fixed inset-0 pointer-events-none ambient-glow z-0" />
      <div className="fixed inset-0 pointer-events-none ambient-grid z-0 opacity-40" />
      <div className="fixed -top-40 left-1/4 w-[500px] h-[500px] rounded-full bg-emerald-500/10 blur-[120px] pointer-events-none z-0" />
      <div className="fixed top-1/2 -right-20 w-[450px] h-[450px] rounded-full bg-blue-500/10 blur-[130px] pointer-events-none z-0" />

      {/* Global Locked Navbar */}
      <header className="fixed top-0 inset-x-0 z-50 w-full backdrop-blur-xl bg-[var(--surface-100)]/90 border-b border-[var(--card-border)] shadow-xs transition-colors">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 sm:h-18 flex items-center justify-between gap-2 sm:gap-4 py-2 sm:py-2.5">
          {/* Brand Logo (Floating Static) */}
          <Link
            href="/"
            className="shrink-0 flex items-center py-1 transition-opacity duration-200 group hover:opacity-90"
          >
            <RampFlowLogo size="md" />
          </Link>

          {/* Navigation Links in Floating Segmented Box (Desktop) */}
          <nav className="hidden lg:flex items-center p-1 rounded-2xl bg-[var(--surface-200)]/60 border border-[var(--card-border)] shadow-xs text-xs font-semibold backdrop-blur-md gap-0.5">
            {NAV_SECTIONS.map((sec) => {
              const isActive = activeSection === sec.id;
              return (
                <a
                  key={sec.id}
                  href={`#${sec.id}`}
                  onClick={(e) => handleNavClick(e, sec.id)}
                  className={`px-3 py-1.5 rounded-xl border text-[11px] font-medium tracking-[0.04em] transition-all duration-200 ease-out cursor-pointer hover:scale-[1.02] active:scale-[0.98] ${
                    isActive
                      ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40 font-bold shadow-xs shadow-emerald-500/10'
                      : 'text-[var(--surface-600)] dark:text-[var(--surface-700)] border-transparent hover:text-emerald-400 hover:bg-emerald-500/10 hover:border-emerald-500/20'
                  }`}
                >
                  {sec.label}
                </a>
              );
            })}
          </nav>

          {/* Right Action Items in Clean Boxed Elements */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {/* Auth Action Button / User Session */}
            {isAuthenticated && user ? (
              <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                <Link
                  href="/app"
                  className="inline-flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-[11px] sm:text-[11.5px] font-bold shadow-md shadow-emerald-500/20 border border-emerald-400/30 transition-all active:scale-[0.98] whitespace-nowrap shrink-0"
                >
                  <span>Launch App</span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                </Link>
                <button
                  type="button"
                  onClick={signOut}
                  className="inline-flex items-center gap-1 p-1.5 sm:px-2.5 sm:py-1.5 rounded-xl bg-[var(--surface-200)]/70 hover:bg-rose-500/10 border border-[var(--card-border)] hover:border-rose-500/30 text-[11px] sm:text-[11.5px] text-[var(--surface-500)] hover:text-rose-400 font-medium shadow-xs transition-colors cursor-pointer shrink-0"
                  title="Sign out of account"
                >
                  <LogOut className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden sm:inline">Sign Out</span>
                </button>
              </div>
            ) : (
              <Link
                href="/auth"
                className="inline-flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-[11px] sm:text-[11.5px] font-bold shadow-md shadow-emerald-500/20 border border-emerald-400/30 transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>Sign In / Sign Up</span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0" />
              </Link>
            )}

            {/* Theme Toggle in Boxed Button */}
            <button
              type="button"
              onClick={toggleTheme}
              className="p-1.5 sm:p-2 rounded-xl bg-[var(--surface-200)] hover:bg-[var(--surface-300)] border border-[var(--card-border)] text-[var(--surface-600)] hover:text-[var(--text-main)] shadow-xs transition-colors focus:outline-none cursor-pointer shrink-0"
              aria-label="Toggle Theme"
              title="Toggle Dark / Light Theme"
            >
              {isDark ? (
                <Sun className="w-4 h-4 sm:w-4.5 sm:h-4.5 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 sm:w-4.5 sm:h-4.5 text-slate-700" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="relative z-10 flex-1 pt-18 sm:pt-20">
        {/* HERO SECTION */}
        <section id="trade" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-14">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
            {/* Left Column: Headline & Pitch */}
            <div className="lg:col-span-7 space-y-5 lg:space-y-6">
              {/* Trust Pill */}
              <div className="inline-flex items-center gap-2 px-3 py-1 sm:px-3.5 sm:py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-xs font-bold tracking-wide">
                <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                <ShinyText text="Low 0.25% Platform Fee • Direct UPI & IMPS Settlement" />
              </div>

              {/* Main Headline */}
              <h1 className="font-heading font-extrabold text-2xl sm:text-4xl lg:text-5xl tracking-tight text-[var(--text-main)] leading-[1.2]">
                Buy & Sell USDT & USDC in India with{' '}
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 via-teal-300 to-emerald-500">
                  Zero Slippage
                </span>
                .
              </h1>

              {/* Sub-headline */}
              <p className="text-xs sm:text-base text-[var(--surface-600)] dark:text-[var(--surface-700)] leading-relaxed max-w-2xl font-medium">
                The institutional-grade P2P protocol. Transfer INR directly from your Indian bank
                via instant UPI or IMPS with automated double-entry custodial release, clean VPA
                verification, and transparent platform fees.
              </p>

              {/* Key Bullet Highlights - Compact 2x2 grid on mobile! */}
              <div className="grid grid-cols-2 gap-2 sm:gap-3.5 pt-1">
                <SpotlightCard className="p-2.5 sm:p-3 rounded-2xl bg-[var(--surface-100)]/80 border border-[var(--card-border)] hover:border-emerald-500/40 transition-colors">
                  <div className="flex items-start gap-2 sm:gap-2.5">
                    <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-emerald-500/10 text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
                      <Zap className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                    </div>
                    <div>
                      <h3 className="font-bold text-[11px] sm:text-xs text-[var(--text-main)] leading-tight">
                        30-Sec UPI
                      </h3>
                      <p className="text-[10px] sm:text-[11px] text-[var(--surface-500)] leading-tight mt-0.5">
                        Instant Delivery
                      </p>
                    </div>
                  </div>
                </SpotlightCard>

                <SpotlightCard className="p-2.5 sm:p-3 rounded-2xl bg-[var(--surface-100)]/80 border border-[var(--card-border)] hover:border-emerald-500/40 transition-colors">
                  <div className="flex items-start gap-2 sm:gap-2.5">
                    <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-teal-500/10 text-teal-400 flex items-center justify-center shrink-0 mt-0.5">
                      <Lock className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                    </div>
                    <div>
                      <h3 className="font-bold text-[11px] sm:text-xs text-[var(--text-main)] leading-tight">
                        Safe Custody
                      </h3>
                      <p className="text-[10px] sm:text-[11px] text-[var(--surface-500)] leading-tight mt-0.5">
                        Multi-Sig Locked
                      </p>
                    </div>
                  </div>
                </SpotlightCard>

                <SpotlightCard className="p-2.5 sm:p-3 rounded-2xl bg-[var(--surface-100)]/80 border border-[var(--card-border)] hover:border-emerald-500/40 transition-colors">
                  <div className="flex items-start gap-2 sm:gap-2.5">
                    <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-emerald-500/10 text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
                      <Coins className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                    </div>
                    <div>
                      <h3 className="font-bold text-[11px] sm:text-xs text-[var(--text-main)] leading-tight">
                        0.25% Platform Fee
                      </h3>
                      <p className="text-[10px] sm:text-[11px] text-[var(--surface-500)] leading-tight mt-0.5">
                        Zero Spreads
                      </p>
                    </div>
                  </div>
                </SpotlightCard>

                <SpotlightCard className="p-2.5 sm:p-3 rounded-2xl bg-[var(--surface-100)]/80 border border-[var(--card-border)] hover:border-emerald-500/40 transition-colors">
                  <div className="flex items-start gap-2 sm:gap-2.5">
                    <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-blue-500/10 text-blue-400 flex items-center justify-center shrink-0 mt-0.5">
                      <ShieldCheck className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                    </div>
                    <div>
                      <h3 className="font-bold text-[11px] sm:text-xs text-[var(--text-main)] leading-tight">
                        Clean VPA Index
                      </h3>
                      <p className="text-[10px] sm:text-[11px] text-[var(--surface-500)] leading-tight mt-0.5">
                        Fraud Protected
                      </p>
                    </div>
                  </div>
                </SpotlightCard>
              </div>

              {/* Protocol Metrics Bar */}
              <div className="grid grid-cols-3 gap-2 sm:gap-4 pt-3 border-t border-[var(--card-border)] text-left">
                <div>
                  <div className="font-heading font-extrabold text-lg sm:text-2xl text-[var(--text-main)] tracking-tight">
                    ₹50 Cr+
                  </div>
                  <div className="text-[10px] sm:text-[11px] font-semibold text-[var(--surface-500)]">
                    Volume Settled
                  </div>
                </div>
                <div>
                  <div className="font-heading font-extrabold text-lg sm:text-2xl text-emerald-400 tracking-tight">
                    &lt; 45s
                  </div>
                  <div className="text-[10px] sm:text-[11px] font-semibold text-[var(--surface-500)]">
                    Avg. Delivery
                  </div>
                </div>
                <div>
                  <div className="font-heading font-extrabold text-lg sm:text-2xl text-teal-400 tracking-tight">
                    0.25%
                  </div>
                  <div className="text-[10px] sm:text-[11px] font-semibold text-[var(--surface-500)]">
                    Platform Fee
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column: Live Trading App Card (Directly embedded, NO preview frame) */}
            <div className="lg:col-span-5 flex flex-col items-center">
              {/* Active Trading Card Container */}
              <div className="w-full max-w-md shadow-2xl rounded-3xl overflow-hidden transition-all duration-300">
                <Suspense fallback={<SkeletonCard />}>
                  <WidgetCard showMenuIcon={false} />
                </Suspense>
              </div>
            </div>
          </div>
        </section>

        {/* WHY CROW-LINK FEATURES GRID */}
        <section
          id="features"
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 border-t border-[var(--card-border)]"
        >
          <div className="text-center max-w-2xl mx-auto space-y-3 mb-10">
            <span className="text-xs uppercase font-extrabold text-emerald-500 tracking-wider">
              Engineered for Trust
            </span>
            <h2 className="font-heading font-extrabold text-2xl sm:text-3xl text-[var(--text-main)]">
              Why Traders Choose RAMP-FLOW
            </h2>
            <p className="text-xs sm:text-sm text-[var(--surface-600)] dark:text-[var(--surface-700)]">
              Built specifically to eliminate payment fraud, frozen bank accounts, and high exchange
              markups.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            <SpotlightCard className="p-5 sm:p-6 rounded-3xl bg-[var(--surface-100)] border border-[var(--card-border)] space-y-3 hover:border-emerald-500/40 transition-colors">
              <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center font-bold">
                <Coins className="w-5 h-5" />
              </div>
              <h3 className="font-heading font-extrabold text-base text-[var(--text-main)]">
                Minimal Platform Fee
              </h3>
              <p className="text-xs text-[var(--surface-500)] leading-relaxed">
                Zero arbitrary exchange markups. Transparent, nominal 0.25% platform processing fee
                and standard blockchain validator gas.
              </p>
            </SpotlightCard>

            <SpotlightCard className="p-5 sm:p-6 rounded-3xl bg-[var(--surface-100)] border border-[var(--card-border)] space-y-3 hover:border-emerald-500/40 transition-colors">
              <div className="w-10 h-10 rounded-2xl bg-teal-500/10 text-teal-400 flex items-center justify-center font-bold">
                <Lock className="w-5 h-5" />
              </div>
              <h3 className="font-heading font-extrabold text-base text-[var(--text-main)]">
                Double-Entry Custody
              </h3>
              <p className="text-xs text-[var(--surface-500)] leading-relaxed">
                Crypto assets are locked in segregated smart custody before payment begins. Sellers
                cannot withdraw or cancel during active settlement.
              </p>
            </SpotlightCard>

            <SpotlightCard className="p-5 sm:p-6 rounded-3xl bg-[var(--surface-100)] border border-[var(--card-border)] space-y-3 hover:border-emerald-500/40 transition-colors">
              <div className="w-10 h-10 rounded-2xl bg-blue-500/10 text-blue-400 flex items-center justify-center font-bold">
                <Landmark className="w-5 h-5" />
              </div>
              <h3 className="font-heading font-extrabold text-base text-[var(--text-main)]">
                Direct UPI / IMPS Rails
              </h3>
              <p className="text-xs text-[var(--surface-500)] leading-relaxed">
                Pay from any Indian bank or UPI application. Instant reconciliation with clean VPA
                checking protects against fraudulent chargebacks.
              </p>
            </SpotlightCard>

            <SpotlightCard className="p-5 sm:p-6 rounded-3xl bg-[var(--surface-100)] border border-[var(--card-border)] space-y-3 hover:border-emerald-500/40 transition-colors">
              <div className="w-10 h-10 rounded-2xl bg-amber-500/10 text-amber-400 flex items-center justify-center font-bold">
                <ShieldAlert className="w-5 h-5" />
              </div>
              <h3 className="font-heading font-extrabold text-base text-[var(--text-main)]">
                Real-Time Compliance
              </h3>
              <p className="text-xs text-[var(--surface-500)] leading-relaxed">
                Immediate admin freeze controls and AML velocity checks ensure safe transactions and
                prevent illegal account actions.
              </p>
            </SpotlightCard>
          </div>
        </section>

        {/* HOW IT WORKS SECTION */}
        <section
          id="how-it-works"
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 border-t border-[var(--card-border)]"
        >
          <div className="text-center max-w-2xl mx-auto space-y-3 mb-10">
            <span className="text-xs uppercase font-extrabold text-emerald-500 tracking-wider">
              Simple 3-Step Process
            </span>
            <h2 className="font-heading font-extrabold text-2xl sm:text-3xl text-[var(--text-main)]">
              How to Buy USDT & USDC in Under 1 Minute
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="relative p-6 rounded-3xl bg-[var(--surface-100)] border border-[var(--card-border)] space-y-3">
              <span className="inline-flex w-8 h-8 rounded-full bg-emerald-500 text-white font-extrabold text-sm items-center justify-center">
                1
              </span>
              <h3 className="font-heading font-extrabold text-base text-[var(--text-main)]">
                Select Asset & Amount
              </h3>
              <p className="text-xs text-[var(--surface-500)] leading-relaxed">
                Choose USDT (TRC20, BEP20, Polygon) or USDC (Polygon), and enter the INR amount you
                wish to trade.
              </p>
            </div>

            <div className="relative p-6 rounded-3xl bg-[var(--surface-100)] border border-[var(--card-border)] space-y-3">
              <span className="inline-flex w-8 h-8 rounded-full bg-emerald-500 text-white font-extrabold text-sm items-center justify-center">
                2
              </span>
              <h3 className="font-heading font-extrabold text-base text-[var(--text-main)]">
                Send INR via UPI / IMPS
              </h3>
              <p className="text-xs text-[var(--surface-500)] leading-relaxed">
                Send payment to the verified seller UPI ID or bank account. The cryptographic
                custody automatically locks the seller’s crypto tokens.
              </p>
            </div>

            <div className="relative p-6 rounded-3xl bg-[var(--surface-100)] border border-[var(--card-border)] space-y-3">
              <span className="inline-flex w-8 h-8 rounded-full bg-emerald-500 text-white font-extrabold text-sm items-center justify-center">
                3
              </span>
              <h3 className="font-heading font-extrabold text-base text-[var(--text-main)]">
                Instant Crypto Release
              </h3>
              <p className="text-xs text-[var(--surface-500)] leading-relaxed">
                Once payment is confirmed, crypto tokens are instantly released to your wallet or
                custodial account with cryptographic receipt.
              </p>
            </div>
          </div>
        </section>

        {/* SUPPORTED CHAINS & TOKENS */}
        <section
          id="supported-chains"
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 border-t border-[var(--card-border)]"
        >
          <div className="text-center max-w-2xl mx-auto space-y-3 mb-10">
            <span className="text-xs uppercase font-extrabold text-emerald-500 tracking-wider">
              Supported Assets & Rails
            </span>
            <h2 className="font-heading font-extrabold text-2xl sm:text-3xl text-[var(--text-main)]">
              USDT & USDC Across 3 High-Speed Networks
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 max-w-4xl mx-auto">
            {[
              {
                token: 'USDT',
                chain: 'TRON (TRC20)',
                fee: '$1.20 Gas',
                speed: 'Instant (< 1 min)',
              },
              {
                token: 'USDT',
                chain: 'BNB Chain (BEP20)',
                fee: '$0.35 Gas',
                speed: 'Ultra-Fast (3s)',
              },
              {
                token: 'USDT & USDC',
                chain: 'Polygon (PoS)',
                fee: '$0.15 Gas',
                speed: 'Fast (15s)',
              },
            ].map((item, idx) => (
              <div
                key={idx}
                className="p-5 rounded-2xl bg-[var(--surface-100)] border border-[var(--card-border)] flex items-center justify-between"
              >
                <div>
                  <div className="font-bold text-sm text-[var(--text-main)]">{item.token}</div>
                  <div className="text-xs text-[var(--surface-500)]">{item.chain}</div>
                </div>
                <div className="text-right">
                  <div className="text-xs font-bold text-emerald-500">{item.fee}</div>
                  <div className="text-[10px] text-[var(--surface-500)]">{item.speed}</div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* COMPLIANCE & SAFETY GUARANTEE */}
        <section
          id="security"
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 border-t border-[var(--card-border)]"
        >
          <div className="p-8 sm:p-10 rounded-3xl bg-gradient-to-br from-[var(--surface-100)] to-[var(--surface-200)] border border-[var(--card-border)] flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="space-y-2 max-w-xl">
              <span className="text-xs uppercase font-extrabold text-emerald-500 tracking-wide">
                Regulatory Standards
              </span>
              <h3 className="font-heading font-extrabold text-xl sm:text-2xl text-[var(--text-main)]">
                FIU-IND Compliant Security Framework
              </h3>
              <p className="text-xs sm:text-sm text-[var(--surface-600)] dark:text-[var(--surface-700)] leading-relaxed">
                RAMP-FLOW operates strict velocity protection, Tier-2 KYC validation, and
                administrative mediation to ensure compliance with Indian anti-money laundering
                (PMLA) regulations and prevent banking freezes.
              </p>
            </div>
            <a
              href="#trade"
              className="px-6 py-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-heading font-extrabold text-sm shadow-lg shadow-emerald-500/25 shrink-0 transition-all cursor-pointer"
            >
              Start Trading Now
            </a>
          </div>
        </section>
      </main>

      {/* Global Footer */}
      <footer className="relative z-10 border-t border-[var(--card-border)] bg-[var(--surface-100)] py-8 transition-colors">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[var(--surface-500)]">
          <div className="flex items-center gap-2">
            <span className="font-bold text-[var(--text-main)]">RAMP-FLOW Protocol</span>
            <span>•</span>
            <span>© 2026 RAMP-FLOW Protocol. All rights reserved.</span>
          </div>

          <div className="flex items-center gap-6 font-medium">
            <a href="#trade" className="hover:text-emerald-500 transition-colors">
              Trade
            </a>
            <a href="#features" className="hover:text-emerald-500 transition-colors">
              Security
            </a>
            <a href="#how-it-works" className="hover:text-emerald-500 transition-colors">
              How It Works
            </a>
            <span className="hover:text-emerald-500 cursor-pointer">Privacy Policy</span>
            <span className="hover:text-emerald-500 cursor-pointer">Terms of Service</span>
          </div>
        </div>
      </footer>

      {/* Auth Modal */}
      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={closeAuthModal}
        onSuccess={() => closeAuthModal()}
      />
    </div>
  );
}
