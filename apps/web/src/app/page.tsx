'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { RampFlowLogo } from '@/components/RampFlowLogo';
import {
  Zap,
  ShieldCheck,
  ArrowRight,
  Lock,
  Sun,
  Moon,
  Coins,
  LogOut,
  ArrowUpRight,
  ChevronDown,
  Activity,
  Scale,
} from 'lucide-react';
import { WidgetCard } from '@/components/WidgetCard';
import { SkeletonCard } from '@/components/SkeletonCard';
import { NavigationProgress } from '@/components/NavigationProgress';
import { AuthModal } from '@/components/AuthModal';
import { LandingMarquee, InteractiveGlassCard } from '@/components/LandingMarquee';
import { useAuth } from '@/lib/useAuth';
import { useTheme } from '@/lib/ThemeProvider';

const NAV_SECTIONS = [
  { id: 'trade', label: 'Trade Crypto' },
  { id: 'features', label: 'Why RAMP-FLOW' },
  { id: 'how-it-works', label: 'How It Works' },
  { id: 'supported-chains', label: 'Supported Chains' },
  { id: 'security', label: 'Compliance & Safety' },
] as const;

export default function Home() {
  const { isDark, toggleTheme } = useTheme();
  const [activeSection, setActiveSection] = useState<string>('trade');
  const [openFaqIndex, setOpenFaqIndex] = useState<number>(0);
  const { user, isAuthenticated, signOut, isAuthModalOpen, closeAuthModal } = useAuth();
  const [signOutError, setSignOutError] = useState<string | null>(null);

  // Scrollspy to automatically synchronize active section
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
      const navHeight = 90;
      const elementPosition = element.getBoundingClientRect().top + window.pageYOffset;
      const offsetPosition = elementPosition - navHeight;
      window.scrollTo({
        top: offsetPosition,
        behavior: 'smooth',
      });
      window.history.pushState(null, '', `#${id}`);
    }
  };

  const handleSignOut = async () => {
    setSignOutError(null);
    const result = await signOut();
    if (!result.ok) {
      setSignOutError(result.error.message);
    }
  };

  return (
    <div className="min-h-screen w-full bg-[var(--bg-page)] text-[var(--text-main)] relative flex flex-col justify-between selection:bg-emerald-500/30 selection:text-[var(--text-main)] p-2 sm:p-4 lg:p-6 pb-0 overflow-x-clip">
      <div className="fixed inset-0 pointer-events-none ambient-glow z-0" />
      <div className="fixed inset-0 pointer-events-none ambient-grid z-0 opacity-60" />
      <NavigationProgress />

      <header className="landing-topbar sticky top-2 sm:top-3 z-40 w-full px-3 sm:px-6 py-3 mb-4 flex items-center justify-between gap-3 rounded-2xl border border-[var(--card-border)] bg-[var(--surface-100)] backdrop-blur-xl shadow-sm">
        <Link
          href="/"
          className="shrink-0 flex items-center py-1 transition-transform duration-200 hover:scale-[1.02] active:scale-[0.98]"
        >
          <RampFlowLogo size="md" />
        </Link>

        <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-1">
          {NAV_SECTIONS.map((sec) => {
            const isActive = activeSection === sec.id;
            return (
              <a
                key={sec.id}
                href={`#${sec.id}`}
                onClick={(e) => handleNavClick(e, sec.id)}
                aria-current={isActive ? 'location' : undefined}
                className={`px-3 py-2 rounded-lg text-xs tracking-wide transition-colors duration-200 cursor-pointer ${
                  isActive
                    ? 'bg-[var(--surface-200)] text-[var(--text-main)] font-bold'
                    : 'text-[var(--text-muted)] hover:bg-[var(--surface-200)] hover:text-[var(--text-main)] font-medium'
                }`}
              >
                {sec.label}
              </a>
            );
          })}
        </nav>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {isAuthenticated && user ? (
            <div className="flex items-center gap-2">
              <Link
                href="/app"
                className="btn-primary-pill px-4 sm:px-5 py-2 sm:py-2.5 text-xs font-semibold flex items-center gap-1.5 shadow-md active:scale-95"
              >
                <span>Launch App</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="w-9 h-9 rounded-full border border-[var(--card-border)] text-[var(--text-main)] hover:bg-[var(--surface-200)] flex items-center justify-center transition-all cursor-pointer"
                title="Sign out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <Link
              href="/auth"
              className="btn-primary-pill px-4 sm:px-5 py-2 sm:py-2.5 text-xs font-semibold flex items-center gap-1.5 shadow-md active:scale-95 cursor-pointer"
            >
              <span className="hidden sm:inline">Sign In / Sign Up</span>
              <span className="sm:hidden">Sign In</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          )}

          <button
            type="button"
            onClick={(e) => toggleTheme(e)}
            className="w-9 h-9 rounded-full border border-[var(--card-border)] text-[var(--text-main)] hover:bg-[var(--surface-200)] flex items-center justify-center transition-all cursor-pointer"
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            aria-pressed={isDark}
            title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {isDark ? (
              <Sun className="w-4 h-4 text-[var(--text-main)]" />
            ) : (
              <Moon className="w-4 h-4 text-[var(--text-main)]" />
            )}
          </button>
        </div>
      </header>
      {signOutError && (
        <div
          role="alert"
          className="fixed top-20 left-1/2 z-50 -translate-x-1/2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-400"
        >
          {signOutError}
        </div>
      )}

      {/* =========================================================================
          NOTCHED MAIN HERO CONTAINER
          Rounded-corner container (rounded-[32px]) framed by #191A19 background,
          with luminous diagonal mesh gradient & smooth inverted curved top cutout.
          ========================================================================= */}
      <div className="relative w-full rounded-[32px] overflow-hidden mesh-gradient-lime text-[var(--hero-ink)] border border-[var(--hero-border)] flex flex-col">
        {/* Faint Dotted World-Map Texture Overlay (Opacity: 0.08) */}
        <div className="absolute inset-0 dotted-map-texture pointer-events-none opacity-[0.08] z-0" />

        {/* HERO BODY */}
        <section id="trade" className="relative z-10 px-4 sm:px-8 lg:px-12 py-10 lg:py-16">
          <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
            {/* Left Column: Headlines & Pitch */}
            <div className="lg:col-span-7 space-y-6 lg:self-start lg:pt-20">
              {/* Main Headline: font-bold (700), tight tracking (-0.03em), tight line-height (1.12), deep obsidian ink (#191A19) */}
              <h1 className="text-3xl sm:text-5xl lg:text-6xl font-bold tracking-[-0.03em] leading-[1.12] text-[var(--hero-ink)]">
                Buy & Sell USDT & USDC in India with Zero Slippage.
              </h1>

              {/* Body & Captions: font-normal (400), muted olive-slate (#333333), relaxed line-height (1.6) */}
              <p className="text-sm sm:text-base font-normal text-[var(--hero-muted)] leading-[1.6] max-w-xl">
                The institutional-grade P2P protocol. Transfer INR directly from your Indian bank
                via instant UPI or IMPS with automated double-entry custody, real-time VPA
                verification, and transparent settlement.
              </p>

              {/* Primary & Secondary CTA Action Pair */}
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link
                  href="/app"
                  className="btn-primary-pill px-6 py-3.5 text-sm font-semibold flex items-center gap-2 shadow-lg active:scale-95"
                >
                  <span>Start Instant Trade</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <a
                  href="#how-it-works"
                  className="btn-secondary-hairline px-6 py-3.5 text-sm font-semibold flex items-center gap-2 active:scale-95 cursor-pointer"
                >
                  <span>Explore Protocol</span>
                  <div className="w-6 h-6 rounded-full border border-[var(--card-border)] flex items-center justify-center">
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </div>
                </a>
              </div>

              {/* Protocol Metrics Bar in JetBrains Mono Tabular Data */}
              <div className="grid grid-cols-3 gap-3 sm:gap-6 pt-6 border-t border-[var(--hero-border)] text-left">
                <div>
                  <div className="font-mono tabular-nums font-bold text-xl sm:text-3xl text-[var(--hero-ink)] tracking-tight">
                    ₹50 Cr+
                  </div>
                  <div className="text-[11px] font-medium text-[var(--hero-muted)] mt-0.5">
                    Volume Settled
                  </div>
                </div>
                <div>
                  <div className="font-mono tabular-nums font-bold text-xl sm:text-3xl text-[var(--hero-ink)] tracking-tight">
                    &lt; 45s
                  </div>
                  <div className="text-[11px] font-medium text-[var(--hero-muted)] mt-0.5">
                    Avg. Delivery
                  </div>
                </div>
                <div>
                  <div className="font-mono tabular-nums font-bold text-xl sm:text-3xl text-[var(--hero-ink)] tracking-tight">
                    0.25%
                  </div>
                  <div className="text-[11px] font-medium text-[var(--hero-muted)] mt-0.5">
                    Platform Fee
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column: Floating Obsidian Cards & Interactive Widget */}
            <div className="lg:col-span-5 flex flex-col items-center relative">
              {/* Main Interactive Obsidian Trading Card */}
              <div className="w-full">
                <Suspense fallback={<SkeletonCard />}>
                  <WidgetCard showMenuIcon={false} />
                </Suspense>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* =========================================================================
          SECTION 2: OBSIDIAN GLASS REDESIGN (EXCLUDING HERO & PRICING TIERS)
          ========================================================================= */}
      <main className="relative z-10 flex-1 py-12 lg:py-20 space-y-20 lg:space-y-24">
        {/* Looping Payment & Network Rail Marquee (Pauses on Hover) */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-5">
          <p className="text-xs font-medium tracking-wider uppercase text-[var(--text-dim)]">
            Direct Indian Payment Rails &amp; Multi-Chain Liquidity
          </p>
          <LandingMarquee speed={60} direction="left">
            {[
              { label: 'UPI Fast Rail', tag: '< 30s', highlight: true },
              { label: 'IMPS Instant', tag: '₹5L+ Limit', highlight: false },
              { label: 'Polygon PoS', tag: '$0.15 Gas', highlight: false },
              { label: 'TRON TRC20', tag: 'Instant', highlight: false },
              { label: 'BNB Smart Chain', tag: 'BEP20', highlight: false },
              { label: 'Tether USDT', tag: '₹91.49', highlight: true },
              { label: 'Circle USDC', tag: 'Native', highlight: false },
              { label: '0.25% Flat Fee', tag: 'Zero Slippage', highlight: false },
            ].map((rail, rIdx) => (
              <InteractiveGlassCard
                key={rIdx}
                className="px-4 py-2.5 !rounded-xl flex items-center gap-2.5 text-xs font-semibold text-[var(--text-main)] shrink-0 cursor-pointer"
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    rail.highlight ? 'bg-[#10B981]' : 'bg-[#22C55E]'
                  }`}
                />
                <span>{rail.label}</span>
                <span className="font-mono tabular-nums text-[10px] text-[var(--brand-text)]">
                  {rail.tag}
                </span>
              </InteractiveGlassCard>
            ))}
          </LandingMarquee>
        </section>

        {/* 3-Card Visual Smoked-Glass Showcase (Reference Image 1 Style) */}
        <section id="features" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="space-y-3 max-w-xl">
              <h2 className="text-2xl sm:text-4xl font-semibold tracking-tight text-[var(--text-main)]">
                Built for{' '}
                <span className="text-[var(--brand-text)]">zero-slippage settlement</span>
              </h2>
            </div>

            <div className="space-y-3 max-w-md">
              <p className="text-xs sm:text-sm text-[var(--text-muted)] leading-relaxed">
                Every P2P order pairs automated double-entry custody with live VPA screening and
                direct bank confirmation — eliminating exchange markups.
              </p>
              <div className="flex items-center gap-3">
                <Link href="/app" className="btn-primary-pill px-4 py-2 text-xs font-semibold">
                  Open Trading Desk
                </Link>
                <a
                  href="#how-it-works"
                  className="btn-secondary-hairline px-4 py-2 text-xs font-medium"
                >
                  How It Works
                </a>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {/* Showcase Card 1: Custody Lock Visual */}
            <InteractiveGlassCard className="p-6 flex flex-col justify-between gap-6">
              <div className="relative rounded-2xl bg-[var(--input-bg)] border border-[var(--card-border)] p-5 overflow-hidden">
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                    <span>Custody Journal</span>
                    <span className="font-mono text-[#22C55E]">BALANCED</span>
                  </div>
                  <div className="h-8 rounded-lg bg-[var(--surface-200)] border border-[var(--card-border)] px-3 flex items-center justify-between text-xs">
                    <span className="text-[var(--text-muted)]">Seller Available</span>
                    <span className="font-mono text-rose-400">-107.89 USDT</span>
                  </div>
                  <div className="h-8 rounded-lg bg-[var(--accent-soft)] border border-[var(--accent-border)] px-3 flex items-center justify-between text-xs">
                    <span className="text-[var(--text-main)] font-medium">Order Custody Lock</span>
                    <span className="font-mono text-[var(--brand-text)]">+107.89 USDT</span>
                  </div>
                </div>
                <div className="mt-4 flex justify-center">
                  <div className="loop-card-icon w-10 h-10 rounded-full bg-[#10B981] text-white flex items-center justify-center shadow-sm border border-white/15">
                    <Lock className="w-4 h-4" />
                  </div>
                </div>
              </div>
              <div className="space-y-1.5">
                <h3 className="text-base font-semibold text-[var(--text-main)]">
                  Double-Entry Custody Lock
                </h3>
                <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                  Crypto is segregated on the ledger before INR leaves your bank. Neither party can
                  withdraw locked funds mid-trade.
                </p>
              </div>
            </InteractiveGlassCard>

            {/* Showcase Card 2: Live Rate & Metrics Visual */}
            <InteractiveGlassCard className="p-6 flex flex-col justify-between gap-6">
              <div className="relative rounded-2xl bg-[var(--input-bg)] border border-[var(--card-border)] p-5 overflow-hidden">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-[11px] text-[var(--text-muted)]">INR / USDT Spread</span>
                  <span className="text-[11px] font-mono tabular-nums font-semibold text-[var(--brand-text)]">
                    1 USDT ≈ ₹91.49
                  </span>
                </div>
                <svg viewBox="0 0 260 90" className="w-full h-24 overflow-visible">
                  <defs>
                    <linearGradient id="emeraldLineFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#10B981" stopOpacity="0.28" />
                      <stop offset="100%" stopColor="#10B981" stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  <path
                    d="M0 64 L48 64 L72 34 L132 34 L164 68 L220 68 L260 44 L260 90 L0 90 Z"
                    fill="url(#emeraldLineFill)"
                  />
                  <path
                    d="M0 64 L48 64 L72 34 L132 34 L164 68 L220 68 L260 44"
                    fill="none"
                    stroke="#10B981"
                    strokeWidth="2"
                  />
                  <line
                    x1="132"
                    y1="8"
                    x2="132"
                    y2="88"
                    stroke="rgba(16,185,129,0.45)"
                    strokeDasharray="3 3"
                  />
                  <circle cx="132" cy="34" r="5" fill="#10B981" stroke="#ffffff" strokeWidth="1.5" />
                </svg>
              </div>
              <div className="space-y-1.5">
                <h3 className="text-base font-semibold text-[var(--text-main)]">
                  Real-Time P2P Price Discovery
                </h3>
                <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                  Compare verified merchant offers or match instantaneously via Express Trade with a
                  transparent 0.25% flat fee.
                </p>
              </div>
            </InteractiveGlassCard>

            {/* Showcase Card 3: Direct UPI vs IMPS Split */}
            <InteractiveGlassCard className="p-6 flex flex-col justify-between gap-6">
              <div className="relative rounded-2xl bg-[var(--input-bg)] border border-[var(--card-border)] p-5 grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-[var(--surface-200)] border border-[var(--card-border)] p-3 space-y-2 text-center">
                  <div className="loop-card-icon w-7 h-7 mx-auto rounded-full bg-[#10B981] text-white text-xs font-bold flex items-center justify-center border border-white/15">
                    A
                  </div>
                  <div className="text-xs font-semibold text-[var(--text-main)]">UPI Fast Rail</div>
                  <div className="text-[11px] font-mono text-[#22C55E]">&lt; 30s</div>
                </div>
                <div className="rounded-xl bg-[var(--surface-200)] border border-[var(--card-border)] p-3 space-y-2 text-center">
                  <div className="loop-card-icon w-7 h-7 mx-auto rounded-full bg-[#059669] text-white text-xs font-bold flex items-center justify-center border border-white/15">
                    B
                  </div>
                  <div className="text-xs font-semibold text-[var(--text-main)]">IMPS Transfer</div>
                  <div className="text-[11px] font-mono text-[var(--brand-text)]">₹5L+ Limit</div>
                </div>
              </div>
              <div className="space-y-1.5">
                <h3 className="text-base font-semibold text-[var(--text-main)]">
                  VPA-Screened Fiat Settlement
                </h3>
                <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                  Every UPI ID is scored against fraud intelligence before trade initiation to
                  protect counterparties from circular holds.
                </p>
              </div>
            </InteractiveGlassCard>
          </div>

          {/* Continuous Looping Feature Cards Carousel */}
          <LandingMarquee className="pt-4" speed={68} direction="left">
            {[
              {
                icon: <Coins className="w-4 h-4 text-[var(--brand-text)]" />,
                title: 'Minimal 0.25% Flat Fee',
                desc: 'Zero hidden exchange markups. Transparent nominal protocol fee and standard chain validator gas.',
              },
              {
                icon: <Lock className="w-4 h-4 text-[var(--brand-text)]" />,
                title: 'Segregated Custody Lock',
                desc: 'Automated lock/release engine guarantees crypto stays reserved until bank receipt is confirmed.',
              },
              {
                icon: <Zap className="w-4 h-4 text-[var(--brand-text)]" />,
                title: 'Instant UPI & IMPS',
                desc: 'Direct peer-to-peer INR transfers straight from your Indian bank account in under 45 seconds.',
              },
              {
                icon: <ShieldCheck className="w-4 h-4 text-[var(--brand-text)]" />,
                title: 'Clean VPA Fraud Index',
                desc: 'Velocity limits, KYC-tiered caps, and VPA screening prevent suspicious payment flows.',
              },
              {
                icon: <Activity className="w-4 h-4 text-[var(--brand-text)]" />,
                title: 'Live Trade Room & Chat',
                desc: 'Countdown timers, UTR verification, and encrypted payment proof uploads inside every order.',
              },
              {
                icon: <Scale className="w-4 h-4 text-[var(--brand-text)]" />,
                title: 'Evidence-Backed Arbitration',
                desc: 'Disputed trades include full timeline logs, chat transcripts, and Super Admin mediation.',
              },
            ].map((tile, idx) => (
              <InteractiveGlassCard
                key={idx}
                tabIndex={0}
                className="w-[290px] sm:w-[320px] shrink-0 p-5 space-y-3 cursor-pointer outline-none"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="loop-card-icon w-9 h-9 rounded-xl bg-[var(--accent-soft)] border border-[var(--accent-border)] flex items-center justify-center">
                    {tile.icon}
                  </div>
                  <ArrowUpRight
                    className="w-3.5 h-3.5 text-[var(--brand-text)] opacity-45 loop-card-arrow"
                    aria-hidden="true"
                  />
                </div>
                <h3 className="text-sm font-semibold text-[var(--text-main)]">{tile.title}</h3>
                <p className="text-xs text-[var(--text-muted)] leading-relaxed">{tile.desc}</p>
              </InteractiveGlassCard>
            ))}
          </LandingMarquee>
        </section>

        {/* HOW IT WORKS */}
        <section id="how-it-works" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="text-center max-w-2xl mx-auto space-y-2.5">
            <h2 className="mx-auto text-2xl sm:text-4xl font-semibold tracking-tight text-[var(--text-main)]">
              How RAMP-FLOW Works
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {[
              {
                step: '01',
                title: 'Lock in Custody',
                desc: 'Seller places USDT or USDC into the automated double-entry custodial wallet.',
                highlight: false,
              },
              {
                step: '02',
                title: 'Pay with UPI / IMPS',
                desc: 'Buyer sends INR directly to seller’s verified bank account and submits UTR proof.',
                highlight: true,
              },
              {
                step: '03',
                title: 'Instant Release',
                desc: 'Upon bank receipt confirmation, locked crypto is released instantly to buyer’s wallet.',
                highlight: false,
              },
            ].map((stepItem, idx) => (
              <InteractiveGlassCard
                key={idx}
                emberVariant={stepItem.highlight}
                className="p-6 space-y-3 cursor-pointer"
              >
                <div
                  className={`font-mono tabular-nums text-3xl font-semibold ${
                    stepItem.highlight ? 'text-white/80' : 'text-[var(--brand-text)]'
                  }`}
                >
                  {stepItem.step}
                </div>
                <h3
                  className={`text-base font-semibold ${
                    stepItem.highlight ? 'text-white' : 'text-[var(--text-main)]'
                  }`}
                >
                  {stepItem.title}
                </h3>
                <p
                  className={`text-xs leading-relaxed ${
                    stepItem.highlight ? 'text-white/85' : 'text-[var(--text-muted)]'
                  }`}
                >
                  {stepItem.desc}
                </p>
              </InteractiveGlassCard>
            ))}
          </div>
        </section>

        {/* SUPPORTED CHAINS */}
        <section id="supported-chains" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="text-center max-w-2xl mx-auto space-y-2.5">
            <h2 className="mx-auto text-2xl sm:text-4xl font-semibold tracking-tight text-[var(--text-main)]">
              USDT &amp; USDC Across 3 High-Speed Networks
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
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
              <InteractiveGlassCard
                key={idx}
                className="p-5 flex items-center justify-between cursor-pointer"
              >
                <div>
                  <div className="font-semibold text-sm text-[var(--text-main)]">{item.token}</div>
                  <div className="text-xs text-[var(--text-muted)]">{item.chain}</div>
                </div>
                <div className="text-right">
                  <div className="text-xs font-mono tabular-nums font-semibold text-[var(--brand-text)]">
                    {item.fee}
                  </div>
                  <div className="text-[11px] text-[var(--text-dim)]">{item.speed}</div>
                </div>
              </InteractiveGlassCard>
            ))}
          </div>
        </section>

        {/* FAQ & COMPLIANCE SECTION (Reference Image 2 Accordion Style) */}
        <section id="security" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
            <div className="lg:col-span-5 space-y-4">
              <h2 className="text-2xl sm:text-4xl font-semibold tracking-tight text-[var(--text-main)]">
                Your Questions{' '}
                <span className="block text-[var(--brand-text)]">Everything You Need</span>
              </h2>
              <p className="text-xs sm:text-sm text-[var(--text-muted)] leading-relaxed">
                RAMP-FLOW enforces FIU-IND aligned velocity protection, Tier-2 KYC checks, and
                transparent dispute arbitration across every INR ↔ stablecoin settlement.
              </p>
              <div className="pt-2">
                <Link
                  href="/app"
                  className="btn-secondary-hairline inline-flex items-center gap-2 text-xs font-semibold"
                >
                  <span>Open P2P Desk</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>

            <div className="lg:col-span-7 space-y-3">
              {[
                {
                  q: 'How does double-entry custody protect my trade?',
                  a: 'The moment a buyer accepts an offer, crypto is debited from the seller’s available balance into a locked custody bucket. Neither party can move those funds until INR receipt is verified or an arbitrator resolves a dispute.',
                },
                {
                  q: 'Are there on-chain gas fees for every P2P trade?',
                  a: 'No. P2P matches settle directly on RAMP-FLOW’s internal double-entry ledger with a flat 0.25% fee. Blockchain gas only applies to external deposits and withdrawals.',
                },
                {
                  q: 'How are bank accounts protected from UPI freezes?',
                  a: 'Every counterparty VPA is scored against our fraud index before matching, paired with KYC-tiered daily/monthly velocity caps and mandatory UTR payment proof.',
                },
                {
                  q: 'What happens if a seller does not release crypto after UPI payment?',
                  a: 'You can escalate the order directly inside the Trade Room. Locked crypto remains frozen in custody while an admin reviews chat logs, timestamps, and bank UTR proof.',
                },
              ].map((faq, idx) => {
                const isOpen = openFaqIndex === idx;
                return (
                  <div
                    key={idx}
                    className={`${
                      isOpen ? 'glass-card-ember' : 'glass-card'
                    } overflow-hidden transition-all`}
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaqIndex(isOpen ? -1 : idx)}
                      aria-expanded={isOpen}
                      className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left cursor-pointer"
                    >
                      <span
                        className={`text-sm font-medium ${
                          isOpen ? 'text-white' : 'text-[var(--text-main)]'
                        }`}
                      >
                        {idx + 1}. {faq.q}
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 shrink-0 transition-transform duration-200 ${
                          isOpen ? 'rotate-180 text-white' : 'text-[var(--text-muted)]'
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <div className="px-5 pb-4 text-xs text-white/85 leading-relaxed">
                        {faq.a}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Pre-Footer Closing CTA Banner (Reference Image 2 Style) */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="glass-card p-7 sm:p-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="space-y-1.5">
              <h2 className="text-xl sm:text-3xl font-semibold text-[var(--text-main)]">
                Ready to settle INR ↔ USDT with zero slippage?
              </h2>
              <p className="text-xs sm:text-sm text-[var(--text-muted)]">
                Start trading in under 45 seconds via direct UPI and IMPS rails.
              </p>
            </div>
            <Link
              href="/app"
              className="btn-primary-pill px-6 py-3.5 text-sm font-semibold flex items-center gap-2 shrink-0 cursor-pointer"
            >
              <span>Start Trading Now</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </section>
      </main>

      {/* Multi-Column Smoked-Glass Footer */}
      <footer className="relative z-10 border-t border-[var(--card-border)] bg-[var(--bg-sidebar)] backdrop-blur-xl pt-12 pb-8 mt-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
            <div className="md:col-span-5 space-y-3">
              <RampFlowLogo size="md" />
              <p className="text-xs text-[var(--text-muted)] max-w-xs leading-relaxed">
                Institutional-grade P2P crypto on/off-ramp for India with double-entry custody and
                direct UPI &amp; IMPS settlement.
              </p>
            </div>

            <div className="md:col-span-2 space-y-2.5 text-xs">
              <div className="font-semibold text-[var(--text-main)]">Protocol</div>
              <div className="flex flex-col gap-2 text-[var(--text-muted)]">
                <a href="#trade" className="hover:text-[var(--brand-text)] transition-colors">
                  Trade Desk
                </a>
                <a href="#features" className="hover:text-[var(--brand-text)] transition-colors">
                  Why RAMP-FLOW
                </a>
                <a href="#how-it-works" className="hover:text-[var(--brand-text)] transition-colors">
                  How It Works
                </a>
              </div>
            </div>

            <div className="md:col-span-2 space-y-2.5 text-xs">
              <div className="font-semibold text-[var(--text-main)]">Networks</div>
              <div className="flex flex-col gap-2 text-[var(--text-muted)]">
                <span>TRON (TRC20)</span>
                <span>BNB Chain (BEP20)</span>
                <span>Polygon (PoS)</span>
              </div>
            </div>

            <div className="md:col-span-3 space-y-2.5 text-xs">
              <div className="font-semibold text-[var(--text-main)]">Compliance</div>
              <div className="flex flex-col gap-2 text-[var(--text-muted)]">
                <a href="#security" className="hover:text-[var(--brand-text)] transition-colors">
                  FIU-IND Framework
                </a>
                <span>VPA Fraud Scoring</span>
                <span>24/7 Dispute Arbitration</span>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[var(--text-dim)] pt-6 border-t border-[var(--card-border)]">
            <span>© 2026 RAMP-FLOW Protocol. All rights reserved.</span>
            <div className="flex items-center gap-6">
              <span className="hover:text-[var(--text-main)] cursor-pointer">Privacy Policy</span>
              <span className="hover:text-[var(--text-main)] cursor-pointer">Terms of Service</span>
            </div>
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
