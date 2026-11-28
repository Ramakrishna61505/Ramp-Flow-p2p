'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowUpDown,
  ChevronDown,
  ArrowRight,
  ShieldCheck,
  Zap,
  Ban,
  AlertTriangle,
  Store,
  Clock,
  CheckCircle2,
} from 'lucide-react';
import { FIAT_CURRENCIES, CRYPTO_TOKENS } from '@/lib/data';
import { FiatCurrency, CryptoToken, QuoteCalculation } from '@/lib/types';
import { useAccountStatus } from '@/lib/useAccountStatus';
import { useAuth } from '@/lib/useAuth';
import { Header } from './Header';
import { FeeAccordion } from './FeeAccordion';
import { CurrencyModal } from './CurrencyModal';
import { AuthModal } from './AuthModal';
import { NavigationProgress } from './NavigationProgress';
import { findBestMatchingAd, P2PAdItem } from '@/lib/p2p';
import { ShinyText } from './reactbits';

interface WidgetCardProps {
  currentMode?: 'buy' | 'sell';
  onModeChange?: (mode: 'buy' | 'sell') => void;
  onNavigateToOrders?: () => void;
  onNavigateToMarketplace?: (params?: {
    mode?: 'buy' | 'sell';
    asset?: string;
    amount?: string;
  }) => void;
  showMenuIcon?: boolean;
  showHeader?: boolean;
}

export function WidgetCard({
  currentMode = 'buy',
  onModeChange,
  onNavigateToOrders,
  onNavigateToMarketplace,
  showMenuIcon = false,
  showHeader = true,
}: WidgetCardProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [isDark, setIsDark] = useState(true);
  const [mode, setMode] = useState<'buy' | 'sell'>(currentMode);
  const [tradeType, setTradeType] = useState<'p2p' | 'express'>('p2p');
  const [selectedFiat, setSelectedFiat] = useState<FiatCurrency>(FIAT_CURRENCIES[0]);
  const [selectedCrypto, setSelectedCrypto] = useState<CryptoToken>(CRYPTO_TOKENS[0]);

  const [fiatInputStr, setFiatInputStr] = useState('10000');
  const [cryptoInputStr, setCryptoInputStr] = useState('');
  const [isFiatEditing, setIsFiatEditing] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'fiat' | 'crypto'>('fiat');
  const [timerSeconds, setTimerSeconds] = useState(15);
  const [showCheckout, setShowCheckout] = useState(false);
  const [showExpressSheet, setShowExpressSheet] = useState(false);
  const [matchedAd, setMatchedAd] = useState<P2PAdItem | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [blockedAlert, setBlockedAlert] = useState<string | null>(null);
  const [isNavigating, setIsNavigating] = useState(false);
  const [isOrderLocking, setIsOrderLocking] = useState(false);

  const { user, isAuthenticated, signOut } = useAuth();
  const { isBlocked, isBanned, accountStatus, statusReason } = useAccountStatus(
    isAuthenticated && user?.walletName ? user.walletName : '',
  );

  // Sync with URL query parameters when loaded
  useEffect(() => {
    if (!searchParams) return;
    const qAmount = searchParams.get('amount');
    if (qAmount && !isNaN(Number(qAmount))) {
      setFiatInputStr(qAmount);
    }
    const qMode = searchParams.get('mode');
    if (qMode === 'buy' || qMode === 'sell') {
      setMode(qMode);
    }
    const qAsset = searchParams.get('asset');
    if (qAsset) {
      const found = CRYPTO_TOKENS.find((c) => c.code === qAsset);
      if (found) setSelectedCrypto(found);
    }
    if (searchParams.get('checkout') === 'true') {
      setShowCheckout(true);
    }
  }, [searchParams]);

  useEffect(() => {
    if (currentMode && currentMode !== mode) {
      setMode(currentMode);
    }
  }, [currentMode]);

  // Toggle Mode
  const handleModeSwitch = (newMode: 'buy' | 'sell') => {
    setMode(newMode);
    onModeChange?.(newMode);
  };

  // Toggle Theme
  const toggleTheme = () => {
    const nextDark = !isDark;
    setIsDark(nextDark);
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('dark', nextDark);
    }
  };

  // Timer countdown
  useEffect(() => {
    const interval = setInterval(() => {
      setTimerSeconds((prev) => (prev > 1 ? prev - 1 : 15));
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  // Unit rate calculation
  const unitRate = useMemo(() => {
    const baseRate = selectedCrypto.priceUSD * selectedFiat.usdRate;
    const margin = mode === 'buy' ? 1.054 : 0.946;
    return baseRate * margin;
  }, [selectedCrypto.priceUSD, selectedFiat.usdRate, mode]);

  // Quote calculation
  const quote = useMemo<QuoteCalculation>(() => {
    const rawFiat = parseFloat(fiatInputStr) || 0;
    const rate = unitRate > 0 ? unitRate : 1;
    const net =
      selectedCrypto.networks.find((n) => n.id === selectedCrypto.selectedNetwork) ||
      selectedCrypto.networks[0];
    const networkFee = (net?.feeUSD || 1.0) * selectedFiat.usdRate;
    const gatewayFee = rawFiat * 0.0025; // Processing / Platform fee

    const totalDeductions = networkFee + gatewayFee;
    const netFiatForCrypto = Math.max(rawFiat - totalDeductions, 0);
    const cryptoAmount = netFiatForCrypto / rate;

    return {
      fiatAmount: rawFiat,
      cryptoAmount,
      unitRate: rate,
      onrampFee: 0,
      networkFee,
      gatewayFee,
      totalPayable: rawFiat,
    };
  }, [fiatInputStr, unitRate, selectedFiat, selectedCrypto]);

  // Sync crypto input when fiat input changes
  useEffect(() => {
    if (isFiatEditing) {
      if (quote.cryptoAmount > 0) {
        setCryptoInputStr(
          quote.cryptoAmount < 0.01 ? quote.cryptoAmount.toFixed(6) : quote.cryptoAmount.toFixed(2),
        );
      } else {
        setCryptoInputStr('0.00');
      }
    }
  }, [isFiatEditing, quote.cryptoAmount]);

  const handleFiatChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setIsFiatEditing(true);
    const val = e.target.value.replace(/[^0-9.]/g, '');
    setFiatInputStr(val);
  };

  const handleCryptoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setIsFiatEditing(false);
    const val = e.target.value.replace(/[^0-9.]/g, '');
    setCryptoInputStr(val);
    const numCrypto = parseFloat(val) || 0;
    const targetFiat = numCrypto * unitRate + quote.networkFee + quote.gatewayFee;
    setFiatInputStr(targetFiat > 0 ? targetFiat.toFixed(2) : '');
  };

  const openModal = (m: 'fiat' | 'crypto') => {
    setModalMode(m);
    setModalOpen(true);
  };

  const toggleMode = () => {
    setMode((prev) => (prev === 'buy' ? 'sell' : 'buy'));
  };

  const presetAmounts = useMemo(() => {
    return [5000, 10000, 25000, 50000];
  }, []);

  const validationError = useMemo(() => {
    const amount = parseFloat(fiatInputStr) || 0;
    if (amount < selectedFiat.min) {
      return `Minimum order limit is ${selectedFiat.symbol}${selectedFiat.min.toLocaleString()}`;
    }
    if (amount > selectedFiat.max) {
      return `Maximum order limit is ${selectedFiat.symbol}${selectedFiat.max.toLocaleString()}`;
    }
    return null;
  }, [fiatInputStr, selectedFiat]);

  const currentNetwork = useMemo(() => {
    return (
      selectedCrypto.networks.find((n) => n.id === selectedCrypto.selectedNetwork) ||
      selectedCrypto.networks[0]
    );
  }, [selectedCrypto]);

  // Real-time matching against active P2P ads (Binance Express Engine)
  const bestMatchResult = useMemo(() => {
    const inr = parseFloat(fiatInputStr) || 0;
    if (inr <= 0) return null;
    return findBestMatchingAd({
      side: mode,
      asset: selectedCrypto.code as 'USDT' | 'USDC',
      fiatAmount: inr,
      network: currentNetwork.id,
    });
  }, [mode, selectedCrypto.code, fiatInputStr, currentNetwork.id]);

  const handleViewAvailableAds = () => {
    if (!isAuthenticated) {
      if (typeof window !== 'undefined' && window.location.pathname === '/') {
        setIsNavigating(true);
        setTimeout(() => {
          router.push(
            `/auth?redirect=/app&mode=${mode}&amount=${fiatInputStr}&asset=${selectedCrypto.code}&tab=market`,
          );
        }, 200);
        return;
      }
      setAuthModalOpen(true);
      return;
    }

    if (typeof window !== 'undefined' && window.location.pathname === '/') {
      setIsNavigating(true);
      setTimeout(() => {
        router.push(
          `/app?tab=market&mode=${mode}&amount=${fiatInputStr}&asset=${selectedCrypto.code}`,
        );
      }, 200);
      return;
    }

    if (onNavigateToMarketplace) {
      onNavigateToMarketplace({
        mode,
        asset: selectedCrypto.code,
        amount: fiatInputStr,
      });
    } else {
      router.push(
        `/app?tab=market&mode=${mode}&amount=${fiatInputStr}&asset=${selectedCrypto.code}`,
      );
    }
  };

  const handleExpressTrade = () => {
    if (!isAuthenticated) {
      if (typeof window !== 'undefined' && window.location.pathname === '/') {
        setIsNavigating(true);
        setTimeout(() => {
          router.push(
            `/auth?redirect=/app&mode=${mode}&amount=${fiatInputStr}&asset=${selectedCrypto.code}&express=true`,
          );
        }, 200);
        return;
      }
      setAuthModalOpen(true);
      return;
    }

    if (isBlocked || isBanned) {
      setBlockedAlert(
        `Account ${accountStatus}: All trading, deposits, and withdrawal actions are strictly blocked by admin compliance.`,
      );
      return;
    }

    const inr = parseFloat(fiatInputStr) || 0;
    if (inr <= 0) return;

    if (!bestMatchResult?.match) {
      handleViewAvailableAds();
      return;
    }

    setMatchedAd(bestMatchResult.match);
    setShowExpressSheet(true);
  };

  return (
    <div
      id="pull-region"
      data-testid="pageCard"
      className="card bg-[var(--surface-100)] relative overflow-hidden max-w-md mx-auto rounded-2xl sm:rounded-3xl w-full shadow-xl border border-[var(--card-border)] flex flex-col transition-all duration-300"
    >
      <NavigationProgress
        isLoading={isNavigating}
        message={
          !isAuthenticated ? 'Redirecting to Sign In / Sign Up...' : 'Launching Main Trading App...'
        }
      />
      {/* Header */}
      {showHeader && (
        <Header
          isDark={isDark}
          onToggleTheme={toggleTheme}
          showMenuIcon={showMenuIcon}
          user={user}
          isAuthenticated={isAuthenticated}
          onSignInClick={() => router.push('/auth')}
          onSignOutClick={signOut}
          tradeMode={mode}
          onTradeModeChange={(m) => handleModeSwitch(m)}
        />
      )}

      {/* Binance P2P Trade Style Tabs: Express Trade vs P2P Market */}
      <div className="px-4 pt-3.5 sm:px-7">
        <div className="flex items-center p-1 rounded-2xl bg-[var(--surface-200)]/80 border border-[var(--card-border)] text-xs font-heading font-extrabold shadow-inner">
          <button
            type="button"
            onClick={() => setTradeType('express')}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl transition-all cursor-pointer ${
              tradeType === 'express'
                ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-md shadow-emerald-500/20'
                : 'text-[var(--surface-500)] hover:text-[var(--text-main)]'
            }`}
          >
            <Zap className="w-3.5 h-3.5 fill-current" />
            <span>Express Trade</span>
          </button>
          <button
            type="button"
            onClick={() => setTradeType('p2p')}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl transition-all cursor-pointer ${
              tradeType === 'p2p'
                ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-md shadow-emerald-500/20'
                : 'text-[var(--surface-500)] hover:text-[var(--text-main)]'
            }`}
          >
            <Store className="w-3.5 h-3.5" />
            <span>P2P Market</span>
          </button>
        </div>
      </div>

      {/* Real-time Compliance Alert Banner */}
      {isAuthenticated && (isBlocked || isBanned) && (
        <div className="mx-5 mt-3 p-3.5 rounded-2xl bg-rose-500/15 border border-rose-500/30 flex items-start gap-2.5 text-xs text-rose-500 animate-in fade-in">
          <Ban className="w-4 h-4 shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <span className="font-heading font-extrabold tracking-wide uppercase">
              Account {accountStatus}
            </span>
            <p className="text-[11px] text-rose-400">
              {statusReason || 'Trading and withdrawals have been suspended by Admin Compliance.'}
            </p>
          </div>
        </div>
      )}

      {/* Main Inputs Body */}
      <div className="px-5 py-4 sm:px-7 space-y-4">
        {/* PAY INPUT GROUP */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs font-semibold text-[var(--surface-500)]">
            <span>{mode === 'buy' ? 'You Pay' : 'You Sell'}</span>
            <ShinyText text="Instant UPI / IMPS" className="text-xs" />
          </div>

          <div className="relative flex items-center justify-between bg-[var(--surface-200)]/70 hover:bg-[var(--surface-200)] border border-[var(--card-border)] focus-within:border-emerald-500/70 focus-within:ring-2 focus-within:ring-emerald-500/15 rounded-2xl p-3 sm:p-3.5 transition-all shadow-inner">
            <div className="flex-1 pr-3">
              <input
                type="text"
                id="fiatInput"
                value={fiatInputStr}
                onChange={handleFiatChange}
                maxLength={15}
                autoComplete="off"
                data-testid="fiatAmount-input"
                inputMode="decimal"
                placeholder="0.00"
                className="w-full bg-transparent text-2xl font-heading font-extrabold text-[var(--text-main)] focus:outline-none tracking-tight"
              />
            </div>

            <button
              type="button"
              onClick={() => openModal('fiat')}
              data-testid="fiatDrawerOpen-button"
              className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[var(--surface-100)] border border-[var(--card-border)] hover:border-emerald-500/40 shadow-xs transition-all active:scale-95 shrink-0 cursor-pointer"
              title="Payment rail: INR (India)"
            >
              <span className="w-5 h-5 rounded-full overflow-hidden inline-flex items-center justify-center border border-white/20 shrink-0 shadow-xs">
                <svg viewBox="0 0 640 480" className="w-full h-full object-cover">
                  <path fill="#FF9933" d="M0 0h640v160H0z" />
                  <path fill="#FFFFFF" d="M0 160h640v160H0z" />
                  <path fill="#138808" d="M0 320h640v160H0z" />
                  <circle cx="320" cy="240" r="40" fill="#000080" />
                  <circle cx="320" cy="240" r="32" fill="#FFFFFF" />
                  <circle cx="320" cy="240" r="8" fill="#000080" />
                </svg>
              </span>
              <span
                className="font-bold text-sm text-[var(--text-main)] tracking-wider"
                data-testid="fiatCode"
              >
                {selectedFiat.code}
              </span>
              <ChevronDown className="w-4 h-4 text-[var(--surface-500)]" />
            </button>
          </div>

          {/* Quick Preset Amount Chips */}
          <div className="flex items-center gap-1.5 pt-1 overflow-x-auto pb-1">
            {presetAmounts.map((amt) => (
              <button
                key={amt}
                type="button"
                onClick={() => {
                  setFiatInputStr(amt.toString());
                  setIsFiatEditing(true);
                }}
                className="px-3 py-1.5 rounded-xl text-xs font-bold bg-[var(--surface-200)] text-[var(--surface-600)] hover:text-emerald-400 hover:bg-emerald-500/15 border border-[var(--card-border)] hover:border-emerald-500/30 transition-all active:scale-95 shrink-0 cursor-pointer"
              >
                +{selectedFiat.symbol}
                {amt >= 1000 ? `${amt / 1000}k` : amt}
              </button>
            ))}
          </div>

          {validationError && (
            <p
              className="text-xs text-red-400 font-bold tracking-tight animate-in fade-in"
              data-testid="minFiatAmount"
            >
              {validationError}
            </p>
          )}
        </div>

        {/* Direction Swap Button */}
        <div className="flex justify-center -my-2.5 relative z-10">
          <button
            type="button"
            onClick={toggleMode}
            className={`w-9 h-9 rounded-full bg-[var(--surface-100)] border border-[var(--card-border)] shadow-md flex items-center justify-center transition-all hover:rotate-180 hover:scale-110 active:scale-90 focus:outline-none cursor-pointer ${
              mode === 'buy'
                ? 'text-emerald-500 hover:text-white hover:bg-emerald-500'
                : 'text-rose-500 hover:text-white hover:bg-rose-500'
            }`}
            aria-label="Reverse Direction"
          >
            <ArrowUpDown className="w-4 h-4" />
          </button>
        </div>

        {/* RECEIVE INPUT GROUP */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs font-semibold text-[var(--surface-500)]">
            <span>{mode === 'buy' ? 'You Receive' : 'You Receive (Estimated)'}</span>
            <button
              type="button"
              onClick={() => openModal('crypto')}
              className="text-emerald-500 hover:underline flex items-center gap-1 cursor-pointer"
            >
              <span>Chain: {currentNetwork.shortName}</span>
              <ChevronDown className="w-3 h-3" />
            </button>
          </div>

          <div className="relative flex items-center justify-between bg-[var(--surface-200)]/70 hover:bg-[var(--surface-200)] border border-[var(--card-border)] focus-within:border-emerald-500/70 focus-within:ring-2 focus-within:ring-emerald-500/15 rounded-2xl p-3 sm:p-3.5 transition-all shadow-inner">
            <div className="flex-1 pr-3">
              <input
                type="text"
                id="cryptoInput"
                value={cryptoInputStr}
                onChange={handleCryptoChange}
                maxLength={15}
                autoComplete="off"
                data-testid="cryptoAmount-input"
                inputMode="decimal"
                placeholder="0.00"
                className="w-full bg-transparent text-2xl font-heading font-extrabold text-[var(--text-main)] focus:outline-none tracking-tight"
              />
            </div>

            <button
              type="button"
              onClick={() => openModal('crypto')}
              data-testid="cryptoDrawerOpen-button"
              className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[var(--surface-100)] border border-[var(--card-border)] hover:border-emerald-500/40 shadow-xs transition-all active:scale-95 shrink-0 cursor-pointer"
            >
              <img
                src={selectedCrypto.logo}
                alt={selectedCrypto.name}
                className="w-6 h-6 rounded-full object-cover"
              />
              <div className="flex flex-col text-left leading-none">
                <span className="font-bold text-sm text-[var(--text-main)]" data-testid="coinCode">
                  {selectedCrypto.code}
                </span>
                <span className="text-[9px] uppercase font-bold text-emerald-500">
                  {currentNetwork.shortName}
                </span>
              </div>
              <ChevronDown className="w-4 h-4 text-[var(--surface-500)]" />
            </button>
          </div>

          <div className="flex items-center justify-between text-xs text-[var(--surface-500)] pt-0.5">
            <span data-testid="coinRate" className="font-medium">
              1 {selectedCrypto.code} ≈ {selectedFiat.symbol}
              {unitRate.toLocaleString(undefined, {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </span>
            <span className="text-[11px] font-semibold text-emerald-500 bg-emerald-500/10 px-2 py-0.5 rounded">
              Fast Network
            </span>
          </div>
        </div>

        {/* Fee Accordion */}
        <FeeAccordion
          quote={quote}
          fiat={selectedFiat}
          crypto={selectedCrypto}
          timerSeconds={timerSeconds}
        />
      </div>

      {/* Card Action Footer */}
      <div className="px-5 pb-6 pt-2 sm:px-7 space-y-3">
        {blockedAlert && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500 text-xs font-semibold flex items-center justify-between">
            <span>{blockedAlert}</span>
            <button
              type="button"
              onClick={() => setBlockedAlert(null)}
              className="text-xs text-rose-400 hover:text-rose-600 font-bold ml-2"
            >
              ✕
            </button>
          </div>
        )}

        {/* In Express Mode: Live Matched Advertiser Summary */}
        {tradeType === 'express' && (
          <div>
            {bestMatchResult?.match ? (
              <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 space-y-1.5 text-xs animate-in fade-in">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1 text-emerald-400 font-extrabold uppercase text-[10px] tracking-wider">
                    <Zap className="w-3.5 h-3.5 fill-emerald-400" /> Best Express Match
                  </span>
                  <span className="font-mono font-bold text-emerald-400">
                    1 {selectedCrypto.code} = ₹{bestMatchResult.match.priceInr}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-[var(--text-main)] flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" /> @
                    {bestMatchResult.match.advertiser}
                    <span className="text-[10px] text-emerald-400">
                      ({bestMatchResult.match.completionRate}%)
                    </span>
                  </span>
                  <span className="text-[var(--surface-500)]">
                    {bestMatchResult.match.paymentMethods.join(' / ')}
                  </span>
                </div>
              </div>
            ) : (
              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/25 space-y-1 text-xs text-amber-400 animate-in fade-in">
                <div className="flex items-center gap-1.5 font-bold">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>
                    No single ad fits ₹{parseFloat(fiatInputStr || '0').toLocaleString('en-IN')}
                  </span>
                </div>
                <p className="text-[11px] text-amber-300/80">
                  Active advertiser limits range from ₹
                  {bestMatchResult?.minAvailableLimit.toLocaleString('en-IN')} to ₹
                  {bestMatchResult?.maxAvailableLimit.toLocaleString('en-IN')}.
                </p>
              </div>
            )}
          </div>
        )}

        {/* Primary Action Button */}
        <button
          type="button"
          onClick={() => {
            if (tradeType === 'express') {
              handleExpressTrade();
            } else {
              handleViewAvailableAds();
            }
          }}
          disabled={
            (isAuthenticated && (isBlocked || isBanned)) ||
            !!validationError ||
            !parseFloat(fiatInputStr)
          }
          className={`w-full py-3.5 sm:py-4 rounded-2xl font-heading font-extrabold text-sm sm:text-base tracking-wide text-white shadow-xl transition-all duration-200 flex items-center justify-center gap-2 ${
            isAuthenticated && (isBlocked || isBanned)
              ? 'bg-rose-600/80 cursor-not-allowed opacity-60'
              : mode === 'sell'
                ? 'bg-gradient-to-r from-rose-500 via-rose-600 to-red-600 hover:from-rose-600 hover:to-red-700 disabled:opacity-50 disabled:cursor-not-allowed shadow-rose-500/25 active:scale-[0.98] cursor-pointer'
                : 'bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-600 hover:from-emerald-600 hover:to-teal-600 disabled:opacity-50 disabled:cursor-not-allowed shadow-emerald-500/25 active:scale-[0.98] cursor-pointer'
          }`}
        >
          <span>
            {isAuthenticated && (isBlocked || isBanned)
              ? `Account ${accountStatus} (Trading Frozen)`
              : tradeType === 'express'
                ? bestMatchResult?.match
                  ? mode === 'sell'
                    ? `⚡ Express Sell — Match Best Buyer`
                    : `⚡ Express Buy — Match Best Seller`
                  : mode === 'sell'
                    ? `View Available Buyers`
                    : `View Available Ads`
                : mode === 'sell'
                  ? `View Available Buyers`
                  : `View Available Ads`}
          </span>
          {!(isAuthenticated && (isBlocked || isBanned)) && <ArrowRight className="w-5 h-5" />}
        </button>

        {/* Secondary Switcher Link / Action */}
        <div className="flex justify-center pt-0.5">
          {tradeType === 'p2p' ? (
            <button
              type="button"
              onClick={() => setTradeType('express')}
              className={`text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer ${
                mode === 'sell'
                  ? 'text-rose-500 hover:text-rose-400'
                  : 'text-emerald-500 hover:text-emerald-400'
              }`}
            >
              <Zap className="w-3.5 h-3.5 fill-current" />
              <span>Or Match Instantly with Express Trade</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleViewAvailableAds}
              className="text-xs font-bold text-[var(--surface-500)] hover:text-[var(--text-main)] flex items-center gap-1 transition-colors cursor-pointer"
            >
              <Store className="w-3.5 h-3.5" />
              <span>Or View All Available Ads in Marketplace</span>
            </button>
          )}
        </div>

        <div className="flex items-center justify-center gap-3 sm:gap-4 text-[10px] sm:text-[11px] text-[var(--surface-500)] font-semibold pt-1 pb-1 flex-wrap">
          <div className="flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
            <span>Zero Hidden Fees</span>
          </div>
          <span>•</span>
          <div className="flex items-center gap-1">
            <Zap className="w-3.5 h-3.5 text-emerald-500 fill-emerald-500" />
            <span>Instant Delivery</span>
          </div>
          <span>•</span>
          <span>VASP Registered</span>
        </div>
      </div>

      {/* Express Trade Order Confirmation Sheet */}
      {showExpressSheet && matchedAd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in">
          <div className="w-full max-w-sm rounded-3xl bg-[var(--surface-100)] border border-[var(--card-border)] p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--card-border)] pb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-emerald-500/15 flex items-center justify-center text-emerald-400">
                  <Zap className="w-4 h-4 fill-emerald-400" />
                </div>
                <div>
                  <span className="text-[10px] uppercase font-extrabold text-emerald-400 tracking-wider">
                    Binance P2P Express Match
                  </span>
                  <h3 className="font-heading font-extrabold text-sm text-[var(--text-main)]">
                    {mode === 'buy' ? 'Express Buy Crypto' : 'Express Sell Crypto'}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowExpressSheet(false)}
                className="w-7 h-7 rounded-full bg-[var(--surface-200)] flex items-center justify-center text-xs font-bold text-[var(--surface-600)] hover:text-[var(--text-main)] cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Matched Merchant Banner */}
            <div className="p-3.5 rounded-2xl bg-[var(--surface-200)] border border-[var(--card-border)] space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <div className="w-6 h-6 rounded-lg bg-emerald-500/20 text-emerald-400 font-bold text-xs flex items-center justify-center">
                    {matchedAd.advertiser.charAt(0).toUpperCase()}
                  </div>
                  <span className="font-extrabold text-xs text-[var(--text-main)]">
                    @{matchedAd.advertiser}
                  </span>
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                </div>
                <span className="text-[11px] font-semibold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full">
                  {matchedAd.completionRate}% Completion
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1 border-t border-[var(--card-border)]/60 text-xs">
                <div>
                  <span className="text-[10px] text-[var(--surface-500)] block">Best Price</span>
                  <span className="font-mono font-bold text-[var(--text-main)]">
                    ₹{matchedAd.priceInr} / {selectedCrypto.code}
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-[10px] text-[var(--surface-500)] block">
                    Settlement Rail
                  </span>
                  <span className="font-bold text-emerald-400">
                    {matchedAd.paymentMethods.join(' / ')}
                  </span>
                </div>
              </div>
            </div>

            {/* Order Summary */}
            <div className="p-3.5 rounded-2xl bg-[var(--surface-200)]/60 border border-[var(--card-border)] space-y-2 text-xs">
              <div className="flex justify-between py-0.5">
                <span className="text-[var(--surface-500)]">
                  {mode === 'buy' ? 'Total Payable:' : 'Total Receive:'}
                </span>
                <span className="font-bold text-[var(--text-main)] font-mono">
                  ₹{parseFloat(fiatInputStr).toLocaleString('en-IN')}
                </span>
              </div>
              <div className="flex justify-between py-0.5">
                <span className="text-[var(--surface-500)]">
                  {mode === 'buy' ? 'Crypto Receive:' : 'Crypto Sell:'}
                </span>
                <span className="font-bold text-emerald-400 font-mono">
                  {(parseFloat(fiatInputStr) / matchedAd.priceInr).toFixed(2)} {selectedCrypto.code}
                </span>
              </div>
              <div className="flex justify-between py-0.5">
                <span className="text-[var(--surface-500)]">Network:</span>
                <span className="font-bold text-[var(--text-main)]">{currentNetwork.name}</span>
              </div>
              <div className="flex justify-between py-0.5">
                <span className="text-[var(--surface-500)]">Platform Fee:</span>
                <span className="font-bold text-emerald-400">₹0.00 (0% Fee)</span>
              </div>
              <div className="flex justify-between py-0.5">
                <span className="text-[var(--surface-500)]">Protection:</span>
                <span className="font-bold text-emerald-400 flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5" /> Double-Entry Custodial
                </span>
              </div>
            </div>

            {/* Payment Counterparty Info if Buying */}
            {mode === 'buy' && (
              <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs space-y-1">
                <div className="text-[10px] font-bold text-emerald-400 uppercase tracking-wide">
                  Seller Payment Destination
                </div>
                <div className="font-mono text-xs font-extrabold text-[var(--text-main)]">
                  UPI ID: {matchedAd.upiId || 'mumbai_fx@okhdfcbank'}
                </div>
                <div className="text-[10px] text-[var(--surface-500)]">
                  Payment window: 15 minutes. Crypto is locked in institutional custody.
                </div>
              </div>
            )}

            <button
              type="button"
              disabled={isOrderLocking}
              onClick={() => {
                setIsOrderLocking(true);
                setTimeout(() => {
                  const generatedId = 'ORD-' + Math.floor(1000 + Math.random() * 9000);
                  const inr = parseFloat(fiatInputStr) || 0;
                  const cryptoQty = parseFloat((inr / matchedAd.priceInr).toFixed(2));
                  try {
                    const stored = localStorage.getItem('crow_user_orders');
                    const list = stored ? JSON.parse(stored) : [];
                    const newOrd = {
                      id: generatedId,
                      adId: matchedAd.id,
                      side: mode,
                      type: mode.toUpperCase(),
                      asset: selectedCrypto.code,
                      network: currentNetwork.name,
                      priceInr: matchedAd.priceInr,
                      fiatAmount: inr,
                      cryptoAmount: cryptoQty,
                      counterparty: `@${matchedAd.advertiser}`,
                      paymentMethod: matchedAd.paymentMethods[0] || 'UPI',
                      upiId:
                        matchedAd.upiId ||
                        `${matchedAd.advertiser.toLowerCase().replace(/[^a-z0-9_]/g, '')}@okhdfcbank`,
                      bankDetails: matchedAd.bankDetails || {
                        accountNumber: '50100492817281',
                        ifsc: 'HDFC0000128',
                        bankName: 'HDFC Bank',
                        accountHolder: matchedAd.advertiser.toUpperCase() + ' DESK',
                      },
                      status: 'PAYMENT_PENDING',
                      createdAt: new Date().toISOString(),
                    };
                    localStorage.setItem('crow_user_orders', JSON.stringify([newOrd, ...list]));
                  } catch {}

                  setIsOrderLocking(false);
                  setShowExpressSheet(false);

                  router.push(`/app?tab=trade-room&orderId=${generatedId}`);
                }, 800);
              }}
              className="w-full py-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 font-heading font-extrabold text-white text-xs shadow-lg shadow-emerald-500/25 transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              {isOrderLocking ? (
                <>
                  <Clock className="w-4 h-4 animate-spin" />
                  <span>Locking Order...</span>
                </>
              ) : (
                <>
                  <span>Confirm & Lock Order</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Checkout Payment Sheet */}
      {showCheckout && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-3xl bg-[var(--surface-100)] border border-[var(--card-border)] p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--card-border)] pb-3">
              <div>
                <span className="text-xs uppercase font-extrabold text-emerald-500">
                  {mode === 'buy' ? 'Confirm P2P Order' : 'Sell Crypto P2P'}
                </span>
                <h3 className="font-heading font-extrabold text-base text-[var(--text-main)]">
                  {selectedFiat.symbol}
                  {quote.totalPayable.toLocaleString()} → {quote.cryptoAmount.toFixed(2)}{' '}
                  {selectedCrypto.code}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowCheckout(false)}
                className="w-7 h-7 rounded-full bg-[var(--surface-200)] flex items-center justify-center text-sm font-bold text-[var(--surface-600)]"
              >
                ✕
              </button>
            </div>

            <div className="p-3 rounded-2xl bg-[var(--surface-200)] border border-[var(--card-border)] space-y-2 text-xs">
              <div className="flex justify-between py-0.5">
                <span className="text-[var(--surface-500)]">Transfer Via:</span>
                <span className="font-bold text-emerald-500">Instant UPI / IMPS</span>
              </div>
              <div className="flex justify-between py-0.5">
                <span className="text-[var(--surface-500)]">UPI ID:</span>
                <span className="font-mono font-bold text-[var(--text-main)]">rampflow@icici</span>
              </div>
              <div className="flex justify-between py-0.5">
                <span className="text-[var(--surface-500)]">Beneficiary:</span>
                <span className="font-bold text-[var(--text-main)]">RAMP-FLOW Custody</span>
              </div>
              <div className="flex justify-between py-0.5">
                <span className="text-[var(--surface-500)]">Network:</span>
                <span className="font-bold text-[var(--text-main)]">{currentNetwork.name}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setShowCheckout(false);
                onNavigateToOrders?.();
              }}
              className="w-full py-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 font-heading font-extrabold text-white text-xs shadow-lg shadow-emerald-500/25 transition-all"
            >
              I Have Paid ₹{quote.totalPayable.toLocaleString()} — View Order
            </button>
          </div>
        </div>
      )}

      {/* Currency Selection Modal */}
      <CurrencyModal
        isOpen={modalOpen}
        mode={modalMode}
        selectedFiat={selectedFiat}
        selectedCrypto={selectedCrypto}
        onSelectFiat={setSelectedFiat}
        onSelectCrypto={(crypto) => {
          const validNetwork = crypto.networks.some((n) => n.id === crypto.selectedNetwork)
            ? crypto.selectedNetwork
            : crypto.networks[0]?.id || '';
          setSelectedCrypto({
            ...crypto,
            selectedNetwork: validNetwork,
          });
        }}
        onSelectNetwork={(netId) => {
          setSelectedCrypto((prev) => ({ ...prev, selectedNetwork: netId }));
        }}
        onClose={() => setModalOpen(false)}
      />

      {/* Auth Modal for Sign In / Sign Up */}
      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={() => {
          setAuthModalOpen(false);
          if (typeof window !== 'undefined' && window.location.pathname === '/') {
            router.push(
              `/app?mode=${mode}&amount=${fiatInputStr}&asset=${selectedCrypto.code}&network=${currentNetwork.id}&checkout=true`,
            );
          } else {
            setShowCheckout(true);
          }
        }}
        pendingOrder={{
          mode,
          fiatAmount: quote.totalPayable,
          cryptoAmount: quote.cryptoAmount,
          cryptoCode: selectedCrypto.code,
          fiatSymbol: selectedFiat.symbol,
        }}
      />
    </div>
  );
}
