'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  Store,
  ShieldCheck,
  CheckCircle2,
  Zap,
  ArrowRight,
  ArrowDownLeft,
  ArrowUpRight,
  Smartphone,
  Building2,
  Search,
  AlertCircle,
  Sparkles,
} from 'lucide-react';
import { Header } from './Header';
import { P2PAdItem, DEFAULT_MARKET_ADS, isMerchantTrusted } from '@/lib/p2p';
import { PostAdModal } from './PostAdModal';
import { ShinyText } from './reactbits';
export type { P2PAdItem };

interface MarketplaceCardProps {
  showMenuIcon?: boolean;
  showHeader?: boolean;
  initialMode?: 'buy' | 'sell';
  onModeChange?: (mode: 'buy' | 'sell') => void;
  initialAsset?: 'ALL' | 'USDT' | 'USDC';
  initialAmount?: string;
  onNavigateToWallet?: () => void;
  onOrderCreated?: (orderId: string) => void;
}

export function MarketplaceCard({
  showMenuIcon = true,
  showHeader = true,
  initialMode = 'buy',
  onModeChange,
  initialAsset = 'ALL',
  initialAmount,
  onNavigateToWallet: _onNavigateToWallet,
  onOrderCreated,
}: MarketplaceCardProps) {
  const [isDark, setIsDark] = useState(true);
  const [mode, setMode] = useState<'buy' | 'sell'>(initialMode);
  const [assetFilter, setAssetFilter] = useState<'ALL' | 'USDT' | 'USDC'>(initialAsset);
  const [paymentFilter, setPaymentFilter] = useState<'ALL' | 'UPI' | 'IMPS'>('ALL');
  const [searchQuery, setSearchQuery] = useState(initialAmount ? `₹${initialAmount}` : '');

  // Synchronize internal mode with parent/header changes
  useEffect(() => {
    if (initialMode && initialMode !== mode) {
      setMode(initialMode);
    }
  }, [initialMode]);

  const handleModeChange = (newMode: 'buy' | 'sell') => {
    setMode(newMode);
    onModeChange?.(newMode);
  };

  // Custom user ads from localStorage
  const [userAds, setUserAds] = useState<P2PAdItem[]>([]);
  const [postAdModalOpen, setPostAdModalOpen] = useState(false);

  // Trade Modal State
  const [selectedAd, setSelectedAd] = useState<P2PAdItem | null>(null);
  const [tradeAmountInr, setTradeAmountInr] = useState('');
  const [tradeCryptoQty, setTradeCryptoQty] = useState('');
  const [tradePaymentMethod, setTradePaymentMethod] = useState<'UPI' | 'IMPS'>('UPI');
  const [tradeError, setTradeError] = useState<string | null>(null);
  const [isOrdering, setIsOrdering] = useState(false);
  const [orderSuccess, setOrderSuccess] = useState<string | null>(null);

  useEffect(() => {
    const loadAds = () => {
      try {
        const stored = localStorage.getItem('crow_p2p_ads');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed)) setUserAds(parsed);
        }
      } catch {}
    };

    loadAds();
    window.addEventListener('crow_ads_updated', loadAds);
    return () => {
      window.removeEventListener('crow_ads_updated', loadAds);
    };
  }, []);

  const toggleTheme = () => {
    const nextDark = !isDark;
    setIsDark(nextDark);
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('dark', nextDark);
    }
  };

  // Combine default ads + user ads
  const allAds = useMemo(() => {
    return [...userAds, ...DEFAULT_MARKET_ADS];
  }, [userAds]);

  // Filter and intelligent price sorting based on active Mode:
  // - In "buy" mode: User wants to BUY crypto -> Show ads where makers are SELLERS (ad.side === 'sell').
  //   Sort by lowest price first (a.priceInr - b.priceInr): lowest price = best buy rate for user!
  // - In "sell" mode: User wants to SELL crypto -> Show ads where makers are BUYERS (ad.side === 'buy').
  //   Sort by highest price first (b.priceInr - a.priceInr): highest price = maximum payout for user!
  const filteredAds = useMemo(() => {
    const targetSide = mode === 'buy' ? 'sell' : 'buy';

    const cleanedQuery = searchQuery.replace(/[₹,\s]/g, '').trim();
    const queryNum = parseFloat(cleanedQuery);
    const isAmountSearch = !isNaN(queryNum) && queryNum > 0;

    const matched = allAds.filter((ad) => {
      // Side match
      if (ad.side !== targetSide) return false;

      // Asset filter
      if (assetFilter !== 'ALL' && ad.asset !== assetFilter) return false;

      // Payment filter
      if (paymentFilter !== 'ALL' && !ad.paymentMethods.includes(paymentFilter)) return false;

      // Search match
      if (searchQuery.trim()) {
        if (isAmountSearch) {
          const withinLimits = queryNum >= ad.minLimitInr && queryNum <= ad.maxLimitInr;
          if (!withinLimits) return false;
        } else {
          const q = searchQuery.toLowerCase().trim();
          const matchAdvertiser = ad.advertiser.toLowerCase().includes(q);
          const matchAsset = ad.asset.toLowerCase().includes(q);
          if (!matchAdvertiser && !matchAsset) return false;
        }
      }

      return true;
    });

    // Intelligent P2P Ordering:
    return matched.sort((a, b) => {
      // User's own posted ads take top precedence
      if (a.isUserCreated && !b.isUserCreated) return -1;
      if (!a.isUserCreated && b.isUserCreated) return 1;

      if (mode === 'buy') {
        return a.priceInr - b.priceInr; // Lowest price first for buyer
      } else {
        return b.priceInr - a.priceInr; // Highest price first for seller
      }
    });
  }, [allAds, mode, assetFilter, paymentFilter, searchQuery]);

  // Dynamic Mode-Aware Best Rate Calculation per Asset:
  // - When Buying: Lowest INR price = cheapest buy rate
  // - When Selling: Highest INR price = highest payout rate
  const bestRateAdIds = useMemo(() => {
    const bestIds = new Set<string>();
    const assetGroups: Record<string, P2PAdItem[]> = {};

    for (const ad of filteredAds) {
      if (!assetGroups[ad.asset]) assetGroups[ad.asset] = [];
      assetGroups[ad.asset].push(ad);
    }

    for (const asset of Object.keys(assetGroups)) {
      const ads = assetGroups[asset];
      if (ads.length === 0) continue;
      let targetPrice = ads[0].priceInr;
      for (const ad of ads) {
        if (mode === 'buy') {
          if (ad.priceInr < targetPrice) targetPrice = ad.priceInr;
        } else {
          if (ad.priceInr > targetPrice) targetPrice = ad.priceInr;
        }
      }
      const topCandidates = ads.filter((ad) => ad.priceInr === targetPrice && !ad.isUserCreated);
      if (topCandidates.length > 0) {
        topCandidates.sort(
          (a, b) => b.completionRate - a.completionRate || b.tradesCount - a.tradesCount,
        );
        bestIds.add(topCandidates[0].id);
      }
    }
    return bestIds;
  }, [filteredAds, mode]);

  // Sync crypto amount when INR amount changes in trade modal
  const handleInrChange = (val: string, ad: P2PAdItem) => {
    setTradeAmountInr(val);
    const num = parseFloat(val);
    if (!isNaN(num) && num > 0) {
      setTradeCryptoQty((num / ad.priceInr).toFixed(2));
    } else {
      setTradeCryptoQty('');
    }
  };

  const handleCryptoChange = (val: string, ad: P2PAdItem) => {
    setTradeCryptoQty(val);
    const num = parseFloat(val);
    if (!isNaN(num) && num > 0) {
      setTradeAmountInr((num * ad.priceInr).toFixed(2));
    } else {
      setTradeAmountInr('');
    }
  };

  // Execute trade order
  const handleConfirmTrade = (ad: P2PAdItem) => {
    const inr = parseFloat(tradeAmountInr);
    if (isNaN(inr) || inr < ad.minLimitInr || inr > ad.maxLimitInr) {
      setTradeError(
        `Amount must be between ₹${ad.minLimitInr.toLocaleString()} and ₹${ad.maxLimitInr.toLocaleString()}`,
      );
      return;
    }

    setTradeError(null);
    setIsOrdering(true);

    setTimeout(() => {
      setIsOrdering(false);
      const generatedOrderId = 'ORD-' + Math.floor(1000 + Math.random() * 9000);
      setOrderSuccess(generatedOrderId);

      // Save to active orders
      try {
        const storedOrders = localStorage.getItem('crow_user_orders');
        const orders = storedOrders ? JSON.parse(storedOrders) : [];
        const newOrder = {
          id: generatedOrderId,
          adId: ad.id,
          side: mode,
          asset: ad.asset,
          network: ad.networks[0],
          priceInr: ad.priceInr,
          fiatAmount: inr,
          cryptoAmount: parseFloat(tradeCryptoQty),
          counterparty: `@${ad.advertiser}`,
          paymentMethod: tradePaymentMethod,
          upiId: ad.upiId || `${ad.advertiser.toLowerCase().replace(/[^a-z0-9_]/g, '')}@okhdfcbank`,
          bankDetails: ad.bankDetails || {
            accountNumber: '50100492817281',
            ifsc: 'HDFC0000128',
            bankName: 'HDFC Bank',
            accountHolder: ad.advertiser.toUpperCase() + ' DESK',
          },
          status: 'PAYMENT_PENDING',
          createdAt: new Date().toISOString(),
        };
        localStorage.setItem('crow_user_orders', JSON.stringify([newOrder, ...orders]));
      } catch {}

      if (onOrderCreated) {
        setTimeout(() => {
          onOrderCreated(generatedOrderId);
        }, 1200);
      }
    }, 1200);
  };

  return (
    <div
      data-testid="marketplace-card-container"
      className="w-full max-w-md mx-auto bg-[var(--surface-100)] rounded-2xl sm:rounded-3xl border border-[var(--card-border)] shadow-xl relative z-10 flex flex-col overflow-hidden transition-all duration-300"
    >
      {showHeader && (
        <Header
          isDark={isDark}
          onToggleTheme={toggleTheme}
          showMenuIcon={showMenuIcon}
          tradeMode={mode}
          onTradeModeChange={(m) => setMode(m)}
        />
      )}

      <div className="p-3.5 sm:p-7 space-y-4 flex-1 overflow-y-auto">
        {/* P2P Mode Switcher (Buy Crypto / Sell Crypto) */}
        <div className="grid grid-cols-2 p-1 rounded-2xl bg-[var(--surface-200)] border border-[var(--card-border)] text-xs font-heading font-extrabold shadow-xs gap-1">
          <button
            type="button"
            onClick={() => handleModeChange('buy')}
            className={`py-2 px-3 rounded-xl transition-all duration-200 ease-out flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 ${
              mode === 'buy'
                ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/25 scale-[1.01]'
                : 'text-[var(--surface-500)] hover:text-emerald-400 hover:bg-emerald-500/10'
            }`}
          >
            <ArrowDownLeft className="w-3.5 h-3.5" />
            <span>Buy Crypto</span>
          </button>
          <button
            type="button"
            onClick={() => handleModeChange('sell')}
            className={`py-2 px-3 rounded-xl transition-all duration-200 ease-out flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 ${
              mode === 'sell'
                ? 'bg-rose-500 text-white shadow-md shadow-rose-500/25 scale-[1.01]'
                : 'text-[var(--surface-500)] hover:text-rose-400 hover:bg-rose-500/10'
            }`}
          >
            <ArrowUpRight className="w-3.5 h-3.5" />
            <span>Sell Crypto</span>
          </button>
        </div>

        {/* Search & Filter Chips Bar */}
        <div className="space-y-2">
          {/* Search Input */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[var(--surface-500)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search merchant or order amount (e.g. ₹10,000)..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-8.5 pr-3 py-2 rounded-xl bg-[var(--surface-200)] border border-[var(--card-border)] text-xs text-[var(--text-main)] placeholder:text-[var(--surface-500)] focus:outline-none focus:border-emerald-500"
            />
          </div>

          {/* Asset & Payment Filter Row */}
          <div className="flex items-center justify-between gap-1 text-[11px]">
            {/* Asset pills */}
            <div className="flex gap-1">
              {(['ALL', 'USDT', 'USDC'] as const).map((a) => (
                <button
                  key={a}
                  type="button"
                  onClick={() => setAssetFilter(a)}
                  className={`px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer ${
                    assetFilter === a
                      ? 'bg-emerald-500 text-white shadow-xs'
                      : 'bg-[var(--surface-200)] text-[var(--surface-500)] hover:text-[var(--text-main)]'
                  }`}
                >
                  {a}
                </button>
              ))}
            </div>

            {/* Payment method pills */}
            <div className="flex gap-1">
              {(['ALL', 'UPI', 'IMPS'] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPaymentFilter(p)}
                  className={`px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer ${
                    paymentFilter === p
                      ? 'bg-[var(--surface-300)] text-emerald-400 border border-emerald-500/30'
                      : 'bg-[var(--surface-200)] text-[var(--surface-500)] hover:text-[var(--text-main)]'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Ad Listings List */}
        <div className="space-y-2.5">
          {filteredAds.length === 0 ? (
            <div className="p-8 rounded-2xl bg-[var(--surface-200)] text-center space-y-2">
              <Store className="w-8 h-8 text-[var(--surface-500)] mx-auto opacity-50" />
              <p className="text-xs text-[var(--surface-500)] font-medium">
                No active P2P ads matching your current criteria.
              </p>
              <button
                type="button"
                onClick={() => {
                  setAssetFilter('ALL');
                  setPaymentFilter('ALL');
                  setSearchQuery('');
                }}
                className="text-xs text-emerald-400 font-bold hover:underline cursor-pointer"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            filteredAds.map((ad) => (
              <div
                key={ad.id}
                className={`p-4 rounded-2xl border transition-all space-y-2.5 ${
                  ad.isUserCreated
                    ? 'bg-emerald-500/5 border-emerald-500/40 shadow-xs'
                    : 'bg-[var(--surface-200)]/70 hover:bg-[var(--surface-200)] border-[var(--card-border)]'
                }`}
              >
                {/* Header row: Merchant name, verification, Trusted Golden Shield, and rating */}
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-heading font-extrabold text-sm text-[var(--text-main)]">
                      @{ad.advertiser}
                    </span>
                    {ad.verified && (
                      <span title="Verified Institutional Trader">
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 fill-emerald-400/20" />
                      </span>
                    )}

                    {/* Subtle Golden Shield Trusted Badge with Trust Hover Card */}
                    {isMerchantTrusted(ad) && (
                      <div className="relative group/trust inline-block">
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-amber-500/10 border border-amber-500/30 text-amber-400 font-extrabold text-[10px] shadow-xs cursor-help hover:bg-amber-500/20 transition-colors">
                          <ShieldCheck className="w-3 h-3 text-amber-400 fill-amber-400/20" />
                          <span>Trusted</span>
                        </span>

                        {/* Hover card showing trust metrics */}
                        <div className="absolute left-0 bottom-full mb-1.5 hidden group-hover/trust:block z-30 w-52 p-2.5 rounded-xl bg-[var(--surface-100)] border border-amber-500/30 shadow-2xl text-[10px] space-y-1.5 pointer-events-none animate-in fade-in duration-150 backdrop-blur-md">
                          <div className="flex items-center justify-between border-b border-[var(--card-border)] pb-1">
                            <span className="font-extrabold text-amber-400 flex items-center gap-1">
                              <ShieldCheck className="w-3.5 h-3.5" />
                              <span>Trusted Pro Merchant</span>
                            </span>
                            <span className="text-[9px] text-[var(--surface-500)] font-medium">
                              {ad.accountAgeDays || 90}+ days active
                            </span>
                          </div>
                          <div className="space-y-1 text-[var(--surface-500)] text-[9.5px]">
                            <div className="flex justify-between">
                              <span>Orders Completed:</span>
                              <span className="font-bold text-[var(--text-main)]">
                                {ad.tradesCount.toLocaleString()}+
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span>Completion Rate:</span>
                              <span className="font-bold text-emerald-400">
                                {ad.completionRate}%
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span>Disputes:</span>
                              <span className="font-bold text-emerald-400">
                                0 Open Disputes (Clean)
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span>Settlement:</span>
                              <span className="font-bold text-[var(--text-main)]">
                                Segregated Custody
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {ad.isUserCreated && (
                      <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400 font-extrabold uppercase">
                        My Ad
                      </span>
                    )}
                  </div>
                  <div className="text-[10px] text-[var(--surface-500)] flex items-center gap-1 font-medium">
                    <span>{ad.tradesCount} trades</span>
                    <span>•</span>
                    <span className="text-emerald-400 font-bold">{ad.completionRate}%</span>
                  </div>
                </div>

                {/* Price & Limits Row */}
                <div className="flex items-end justify-between">
                  <div>
                    <span className="text-[10px] text-[var(--surface-500)] uppercase font-semibold block">
                      Price per 1 {ad.asset}
                    </span>
                    <div className="flex items-baseline gap-2">
                      <span className="font-heading font-extrabold text-xl text-[var(--text-main)] tracking-tight">
                        ₹{ad.priceInr.toFixed(2)}
                      </span>
                      {bestRateAdIds.has(ad.id) && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-black text-emerald-400 drop-shadow-[0_0_8px_rgba(52,211,153,0.85)] tracking-wide select-none">
                          <Sparkles className="w-3 h-3 text-emerald-300 animate-pulse shrink-0" />
                          <ShinyText
                            text="Best Rate"
                            speed={2.2}
                            className="text-emerald-300 font-black drop-shadow-[0_0_12px_rgba(52,211,153,0.95)]"
                          />
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="text-right">
                    <span className="text-[10px] text-[var(--surface-500)] uppercase font-semibold block">
                      Available Quantity
                    </span>
                    <span className="font-mono font-bold text-xs text-[var(--text-main)]">
                      {ad.availableQuantity.toLocaleString()} {ad.asset}
                    </span>
                  </div>
                </div>

                {/* Limits & Payment Methods Row */}
                <div className="flex items-center justify-between pt-1 border-t border-[var(--card-border)]/50 text-[11px]">
                  <div className="space-y-0.5">
                    <span className="text-[10px] text-[var(--surface-500)] block">
                      Order Limit:
                    </span>
                    <span className="font-bold text-[var(--text-main)]">
                      ₹{ad.minLimitInr.toLocaleString()} - ₹{ad.maxLimitInr.toLocaleString()}
                    </span>
                  </div>

                  {/* Payment rails tags */}
                  <div className="flex items-center gap-1">
                    {ad.paymentMethods.map((pm) => (
                      <span
                        key={pm}
                        className="px-2 py-0.5 rounded-md bg-[var(--surface-100)] border border-[var(--card-border)] text-[10px] font-bold text-[var(--surface-600)] flex items-center gap-1"
                      >
                        {pm === 'UPI' ? (
                          <Smartphone className="w-2.5 h-2.5 text-emerald-400" />
                        ) : (
                          <Building2 className="w-2.5 h-2.5 text-blue-400" />
                        )}
                        <span>{pm}</span>
                      </span>
                    ))}
                  </div>
                </div>

                {/* Action CTA: Open Trade Drawer */}
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedAd(ad);
                      setTradeAmountInr(String(ad.minLimitInr));
                      setTradeCryptoQty((ad.minLimitInr / ad.priceInr).toFixed(2));
                      setTradePaymentMethod(ad.paymentMethods[0]);
                      setTradeError(null);
                      setOrderSuccess(null);
                    }}
                    className={`w-full py-2.5 px-4 rounded-xl font-heading font-extrabold text-xs shadow-md transition-all active:scale-98 cursor-pointer flex items-center justify-center gap-1.5 ${
                      mode === 'buy'
                        ? 'bg-emerald-500 hover:bg-emerald-600 text-white shadow-emerald-500/25'
                        : 'bg-rose-500 hover:bg-rose-600 text-white shadow-rose-500/25'
                    }`}
                  >
                    <span>{mode === 'buy' ? `Buy ${ad.asset}` : `Sell ${ad.asset}`}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Trade Modal (Order Creation) */}
      {selectedAd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="w-full max-w-sm rounded-3xl bg-[var(--surface-100)] border border-[var(--card-border)] p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--card-border)] pb-3">
              <div>
                <span className="text-xs uppercase font-extrabold text-emerald-400">
                  {mode === 'buy' ? 'Buy Crypto P2P Order' : 'Sell Crypto P2P Order'}
                </span>
                <h3 className="font-heading font-extrabold text-base text-[var(--text-main)]">
                  Trade with @{selectedAd.advertiser}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedAd(null)}
                className="w-7 h-7 rounded-full bg-[var(--surface-200)] flex items-center justify-center text-xs font-bold text-[var(--surface-600)] cursor-pointer"
              >
                ✕
              </button>
            </div>

            {tradeError && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs font-semibold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{tradeError}</span>
              </div>
            )}

            {orderSuccess ? (
              <div className="py-6 text-center space-y-3">
                <div className="w-12 h-12 mx-auto rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
                  <CheckCircle2 className="w-7 h-7" />
                </div>
                <h4 className="font-heading font-extrabold text-base text-[var(--text-main)]">
                  Order Locked: {orderSuccess}
                </h4>
                <p className="text-xs text-[var(--surface-500)]">
                  Assets are safely locked in double-entry custody.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    const id = orderSuccess;
                    setSelectedAd(null);
                    onOrderCreated?.(id);
                  }}
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white font-extrabold text-xs shadow-md transition-all cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <Zap className="w-4 h-4 fill-white" />
                  <span>Enter Trade Room & In-App Chat →</span>
                </button>
              </div>
            ) : (
              <div className="space-y-3 text-xs">
                {/* Rate Card */}
                <div className="p-3 rounded-xl bg-[var(--surface-200)] flex justify-between items-center">
                  <span className="text-[var(--surface-500)]">Merchant Rate:</span>
                  <span className="font-bold text-emerald-400 text-sm">
                    ₹{selectedAd.priceInr.toFixed(2)} / {selectedAd.asset}
                  </span>
                </div>

                {/* Amount in INR */}
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px]">
                    <label className="font-semibold text-[var(--surface-500)]">
                      {mode === 'buy' ? 'I Want to Pay' : 'I Want to Receive'} (INR)
                    </label>
                    <span className="text-[var(--surface-500)]">
                      Limit: ₹{selectedAd.minLimitInr.toLocaleString()} - ₹
                      {selectedAd.maxLimitInr.toLocaleString()}
                    </span>
                  </div>
                  <div className="relative">
                    <input
                      type="number"
                      placeholder="Enter INR Amount"
                      value={tradeAmountInr}
                      onChange={(e) => handleInrChange(e.target.value, selectedAd)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--surface-200)] border border-[var(--card-border)] text-sm font-bold text-[var(--text-main)] focus:outline-none focus:border-emerald-500"
                    />
                    <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-[var(--surface-500)]">
                      INR
                    </span>
                  </div>

                  {/* Quick percentage presets */}
                  <div className="flex gap-1.5 pt-1">
                    {[
                      { label: 'Min', pct: 0 },
                      { label: '25%', pct: 0.25 },
                      { label: '50%', pct: 0.5 },
                      { label: '75%', pct: 0.75 },
                      { label: 'Max', pct: 1 },
                    ].map((p) => (
                      <button
                        key={p.label}
                        type="button"
                        onClick={() => {
                          const range = selectedAd.maxLimitInr - selectedAd.minLimitInr;
                          const target = Math.round(selectedAd.minLimitInr + range * p.pct);
                          handleInrChange(String(target), selectedAd);
                        }}
                        className="flex-1 py-1 rounded-lg bg-[var(--surface-200)] hover:bg-[var(--surface-300)] border border-[var(--card-border)] text-[10px] font-bold text-[var(--surface-500)] hover:text-emerald-400 transition-colors cursor-pointer"
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Quantity in Crypto */}
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px]">
                    <label className="font-semibold text-[var(--surface-500)]">
                      {mode === 'buy' ? 'I Will Receive' : 'I Will Sell'} ({selectedAd.asset})
                    </label>
                    <span className="text-[var(--surface-500)]">
                      Available: {selectedAd.availableQuantity} {selectedAd.asset}
                    </span>
                  </div>
                  <div className="relative">
                    <input
                      type="number"
                      placeholder="Crypto Quantity"
                      value={tradeCryptoQty}
                      onChange={(e) => handleCryptoChange(e.target.value, selectedAd)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--surface-200)] border border-[var(--card-border)] text-sm font-bold text-[var(--text-main)] focus:outline-none focus:border-emerald-500"
                    />
                    <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-emerald-400">
                      {selectedAd.asset}
                    </span>
                  </div>
                </div>

                {/* Payment Method Selector */}
                <div className="space-y-1.5">
                  <label className="font-semibold text-[var(--surface-500)]">
                    Select Payment Rail
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {selectedAd.paymentMethods.map((pm) => (
                      <button
                        key={pm}
                        type="button"
                        onClick={() => setTradePaymentMethod(pm)}
                        className={`p-2.5 rounded-xl border flex items-center justify-center gap-1.5 font-bold transition-all cursor-pointer ${
                          tradePaymentMethod === pm
                            ? 'bg-emerald-500/15 border-emerald-500 text-emerald-400'
                            : 'bg-[var(--surface-200)] border-[var(--card-border)] text-[var(--surface-500)]'
                        }`}
                      >
                        {pm === 'UPI' ? (
                          <Smartphone className="w-3.5 h-3.5" />
                        ) : (
                          <Building2 className="w-3.5 h-3.5" />
                        )}
                        <span>{pm}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Security Guarantee */}
                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[11px] flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>Double-entry custody locks crypto automatically before payment.</span>
                </div>

                <button
                  type="button"
                  disabled={isOrdering}
                  onClick={() => handleConfirmTrade(selectedAd)}
                  className={`w-full py-3.5 rounded-xl text-white font-heading font-extrabold text-sm shadow-lg flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-98 disabled:opacity-50 ${
                    mode === 'buy'
                      ? 'bg-emerald-500 hover:bg-emerald-600 shadow-emerald-500/25'
                      : 'bg-rose-500 hover:bg-rose-600 shadow-rose-500/25'
                  }`}
                >
                  {isOrdering ? (
                    <Zap className="w-4 h-4 animate-spin text-white" />
                  ) : (
                    <ShieldCheck className="w-4 h-4" />
                  )}
                  <span>
                    {isOrdering
                      ? 'Locking Order...'
                      : `Confirm ${mode === 'buy' ? 'Buy' : 'Sell'} & Lock Order`}
                  </span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Dedicated Post Ad Modal directly in Marketplace */}
      <PostAdModal
        isOpen={postAdModalOpen}
        onClose={() => setPostAdModalOpen(false)}
        initialSide={mode === 'buy' ? 'sell' : 'buy'}
        onAdCreated={(newAd) => {
          setUserAds((prev) => [newAd, ...prev]);
        }}
      />
    </div>
  );
}
