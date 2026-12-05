'use client';

import React, { useState, useEffect } from 'react';
import {
  Store,
  AlertCircle,
  CheckCircle2,
  Smartphone,
  Building2,
} from 'lucide-react';
import { P2PAdItem } from '@/lib/p2p';
import { useAuth } from '@/lib/useAuth';

interface PostAdModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialSide?: 'buy' | 'sell';
  userBalances?: Record<string, number>;
  onAdCreated?: (ad: P2PAdItem) => void;
  onNavigateToMarket?: () => void;
}

export function PostAdModal({
  isOpen,
  onClose,
  initialSide = 'sell',
  userBalances = { USDT: 1250.5, USDC: 600.0 },
  onAdCreated,
  onNavigateToMarket,
}: PostAdModalProps) {
  const { user } = useAuth();

  const [adSide, setAdSide] = useState<'sell' | 'buy'>(initialSide);
  const [adAsset, setAdAsset] = useState<'USDT' | 'USDC'>('USDT');
  const [adNetwork, setAdNetwork] = useState<string>('Polygon');
  const [adAmount, setAdAmount] = useState('');
  const [adPriceInr, setAdPriceInr] = useState('89.50');
  const [adMinInr, setAdMinInr] = useState('500');
  const [adMaxInr, setAdMaxInr] = useState('');
  const [adPaymentUpi, setAdPaymentUpi] = useState(Boolean(user?.upiId));
  const [adPaymentImps, setAdPaymentImps] = useState(false);
  const [adUpiId, setAdUpiId] = useState(user?.upiId ?? '');
  const [adBankName, setAdBankName] = useState('HDFC Bank');
  const [adAccountHolder, setAdAccountHolder] = useState(user?.displayName || '');
  const [adAccountNumber, setAdAccountNumber] = useState('98765432104892');
  const [adIfsc, setAdIfsc] = useState('HDFC0001234');
  const [adTerms, setAdTerms] = useState('Instant UPI / IMPS settlement. 100% custodial release.');

  const [adError, setAdError] = useState<string | null>(null);
  const [adSuccess, setAdSuccess] = useState(false);
  const [createdAdId, setCreatedAdId] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setAdSide(initialSide);
      setAdError(null);
      setAdSuccess(false);
    }
  }, [isOpen, initialSide]);

  // Update adMaxInr placeholder/default when qty or price changes
  useEffect(() => {
    const qty = parseFloat(adAmount);
    const price = parseFloat(adPriceInr);
    if (!isNaN(qty) && qty > 0 && !isNaN(price) && price > 0) {
      const total = Math.round(qty * price);
      setAdMaxInr(String(total));
    }
  }, [adAmount, adPriceInr]);

  if (!isOpen) return null;

  const availableBal = userBalances[adAsset] || 0;
  const adAmountNum = parseFloat(adAmount);
  const isAdOverBalance = adSide === 'sell' && !isNaN(adAmountNum) && adAmountNum > availableBal;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const qty = parseFloat(adAmount);
    const price = parseFloat(adPriceInr);
    const minInr = parseFloat(adMinInr) || 500;
    const maxInr = parseFloat(adMaxInr) || Math.round(qty * price);

    if (isNaN(qty) || qty <= 0) {
      setAdError('Please specify a valid crypto quantity (greater than 0).');
      return;
    }

    if (adSide === 'sell' && qty > availableBal) {
      setAdError(
        `Listing quantity (${qty} ${adAsset}) cannot exceed available wallet balance of ${availableBal.toFixed(2)} ${adAsset}.`,
      );
      return;
    }

    if (isNaN(price) || price <= 0) {
      setAdError('Please specify a valid INR price.');
      return;
    }

    if (minInr <= 0) {
      setAdError('Minimum INR limit must be greater than zero.');
      return;
    }

    if (maxInr < minInr) {
      setAdError('Maximum INR limit must be greater than or equal to Minimum limit.');
      return;
    }

    if (!adPaymentUpi && !adPaymentImps) {
      setAdError('Please select at least one payment method (UPI or IMPS).');
      return;
    }

    if (adPaymentUpi && !adUpiId.trim()) {
      setAdError('Please provide a valid UPI ID (e.g. username@okhdfcbank).');
      return;
    }

    if (adPaymentImps && (!adAccountNumber.trim() || !adIfsc.trim())) {
      setAdError('Please provide both Account Number and IFSC Code for IMPS.');
      return;
    }

    setAdError(null);

    const methods: ('UPI' | 'IMPS')[] = [];
    if (adPaymentUpi) methods.push('UPI');
    if (adPaymentImps) methods.push('IMPS');

    const networks = adAsset === 'USDC' ? ['Polygon'] : [adNetwork];
    const generatedId = 'ad-user-' + Date.now();

    const newAd: P2PAdItem = {
      id: generatedId,
      advertiser: user?.walletName || 'crow_trader',
      verified: true,
      tradesCount: 12,
      completionRate: 100.0,
      side: adSide,
      asset: adAsset,
      networks,
      priceInr: price,
      availableQuantity: qty,
      minLimitInr: minInr,
      maxLimitInr: maxInr,
      paymentMethods: methods,
      paymentWindowMin: 15,
      upiId: adPaymentUpi ? adUpiId.trim() : undefined,
      bankDetails: adPaymentImps
        ? {
            accountNumber: adAccountNumber.trim(),
            ifsc: adIfsc.trim().toUpperCase(),
            bankName: adBankName.trim(),
            accountHolder: adAccountHolder.trim(),
          }
        : undefined,
      terms: adTerms.trim(),
      isUserCreated: true,
    };

    // Save to localStorage
    try {
      const stored = localStorage.getItem('crow_p2p_ads');
      const existing = stored ? JSON.parse(stored) : [];
      const updated = [newAd, ...(Array.isArray(existing) ? existing : [])];
      localStorage.setItem('crow_p2p_ads', JSON.stringify(updated));

      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('crow_ads_updated', { detail: updated }));
      }
    } catch {}

    setCreatedAdId(generatedId);
    setAdSuccess(true);
    onAdCreated?.(newAd);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md animate-in fade-in duration-200">
      <div className="w-full max-w-md rounded-3xl glass-card p-5 sm:p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-[var(--card-border)] pb-3">
          <div>
            <span className="text-xs uppercase font-extrabold text-[var(--brand-text)] tracking-wider">
              P2P Merchant Engine
            </span>
            <h3 className="font-heading font-extrabold text-base text-[var(--text-main)]">
              Create P2P Advertisement
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-full bg-[var(--surface-200)] flex items-center justify-center text-xs font-bold text-[var(--surface-600)] hover:text-[var(--text-main)] cursor-pointer"
          >
            ✕
          </button>
        </div>

        {adError && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{adError}</span>
          </div>
        )}

        {adSuccess ? (
          <div className="py-6 text-center space-y-4">
            <div className="w-14 h-14 mx-auto rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <div>
              <h4 className="font-heading font-extrabold text-lg text-[var(--text-main)]">
                P2P Ad Published Successfully!
              </h4>
              <p className="text-xs text-[var(--surface-500)] mt-1">
                Ad ID: <span className="font-mono text-emerald-400">{createdAdId}</span>
              </p>
              <p className="text-xs text-[var(--surface-500)] mt-1">
                Your advertisement is now live on the P2P Marketplace for verified peer
                counterparties.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="py-2.5 rounded-xl bg-[var(--surface-200)] text-[var(--text-main)] font-bold text-xs hover:bg-[var(--surface-300)] transition-colors cursor-pointer"
              >
                Done
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onNavigateToMarket?.();
                }}
                className="py-2.5 btn-primary-pill font-bold text-xs cursor-pointer"
              >
                View in Marketplace →
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
            {/* Trade Intent Toggle */}
            <div className="space-y-1">
              <label className="font-semibold text-[var(--surface-500)]">Trade Intent</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setAdSide('sell')}
                  className={`py-2 rounded-xl border font-bold transition-all cursor-pointer ${
                    adSide === 'sell'
                      ? 'bg-rose-500/15 border-rose-500 text-rose-400 font-extrabold shadow-xs'
                      : 'bg-[var(--surface-200)] border-[var(--card-border)] text-[var(--surface-500)] hover:text-rose-400'
                  }`}
                >
                  Sell Crypto (From Wallet)
                </button>
                <button
                  type="button"
                  onClick={() => setAdSide('buy')}
                  className={`py-2 rounded-xl border font-bold transition-all cursor-pointer ${
                    adSide === 'buy'
                      ? 'bg-[var(--accent-soft)] border-[var(--accent-border)] text-[var(--brand-text)] font-extrabold shadow-xs'
                      : 'bg-[var(--input-bg)] border-[var(--card-border)] text-[var(--surface-500)] hover:text-[var(--brand-text)]'
                  }`}
                >
                  Buy Crypto (With INR)
                </button>
              </div>
            </div>

            {/* Asset Selector */}
            <div className="space-y-1">
              <label className="font-semibold text-[var(--surface-500)]">Select Asset</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setAdAsset('USDT');
                    setAdNetwork('Polygon');
                  }}
                  className={`py-2 rounded-xl border font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                    adAsset === 'USDT'
                      ? 'bg-[var(--accent-soft)] border-[var(--accent-border)] text-[var(--brand-text)]'
                      : 'bg-[var(--input-bg)] border-[var(--card-border)] text-[var(--surface-500)]'
                  }`}
                >
                  <span className="w-2 h-2 rounded-full bg-[#22C55E]" />
                  <span>USDT</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAdAsset('USDC');
                    setAdNetwork('Polygon');
                  }}
                  className={`py-2 rounded-xl border font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                    adAsset === 'USDC'
                      ? 'bg-blue-500/15 border-blue-500 text-blue-400'
                      : 'bg-[var(--surface-200)] border-[var(--card-border)] text-[var(--surface-500)]'
                  }`}
                >
                  <span className="w-2 h-2 rounded-full bg-blue-400" />
                  <span>USDC (Polygon)</span>
                </button>
              </div>
            </div>

            {/* Amount with Available Balance check & MAX button */}
            <div className="space-y-1">
              <div className="flex justify-between items-center text-[11px]">
                <label className="font-semibold text-[var(--surface-500)]">
                  Ad Total Quantity ({adAsset})
                </label>
                <span className="text-[10px] text-[var(--brand-text)] font-bold tabular-nums">
                  Available: {availableBal.toFixed(2)} {adAsset}
                </span>
              </div>
              <div className="relative">
                <input
                  type="number"
                  step="0.01"
                  placeholder="Enter crypto quantity"
                  value={adAmount}
                  onChange={(e) => setAdAmount(e.target.value)}
                  className={`w-full pl-3.5 pr-14 py-2 rounded-xl bg-[var(--surface-200)] border text-sm font-bold text-[var(--text-main)] focus:outline-none ${
                    isAdOverBalance
                      ? 'border-rose-500 focus:border-rose-500'
                      : 'border-[var(--card-border)] focus:border-neutral-500'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setAdAmount(String(availableBal))}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 px-2 py-0.5 rounded bg-[var(--accent-soft)] text-[var(--brand-text)] border border-[var(--accent-border)] font-extrabold text-[10px] uppercase cursor-pointer"
                >
                  MAX
                </button>
              </div>

              {isAdOverBalance && (
                <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-400 text-[11px] flex items-center justify-between gap-2 mt-1">
                  <span>
                    Exceeds custodial balance ({availableBal.toFixed(2)} {adAsset}).
                  </span>
                </div>
              )}
            </div>

            {/* Price in INR */}
            <div className="space-y-1">
              <label className="font-semibold text-[var(--surface-500)]">
                Fixed Price per 1 {adAsset} (INR)
              </label>
              <input
                type="number"
                step="0.05"
                value={adPriceInr}
                onChange={(e) => setAdPriceInr(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-[var(--surface-200)] border border-[var(--card-border)] text-sm font-bold text-[var(--text-main)] focus:outline-none focus:border-neutral-500"
              />
            </div>

            {/* Order Limits (Min / Max INR) */}
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="font-semibold text-[var(--surface-500)]">Min Limit (INR)</label>
                <input
                  type="number"
                  placeholder="500"
                  value={adMinInr}
                  onChange={(e) => setAdMinInr(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-[var(--surface-200)] border border-[var(--card-border)] text-xs font-bold text-[var(--text-main)] focus:outline-none focus:border-neutral-500"
                />
              </div>
              <div className="space-y-1">
                <label className="font-semibold text-[var(--surface-500)]">Max Limit (INR)</label>
                <input
                  type="number"
                  placeholder="Total INR"
                  value={adMaxInr}
                  onChange={(e) => setAdMaxInr(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-[var(--surface-200)] border border-[var(--card-border)] text-xs font-bold text-[var(--text-main)] focus:outline-none focus:border-neutral-500"
                />
              </div>
            </div>

            {/* Payment Methods Checkboxes */}
            <div className="space-y-1.5">
              <label className="font-semibold text-[var(--surface-500)]">
                Accepted Payment Methods
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="p-2.5 rounded-xl bg-[var(--surface-200)] border border-[var(--card-border)] flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={adPaymentUpi}
                    onChange={(e) => setAdPaymentUpi(e.target.checked)}
                    className="rounded accent-[#10B981] cursor-pointer"
                  />
                  <span className="font-bold flex items-center gap-1">
                    <Smartphone className="w-3.5 h-3.5 text-[var(--brand-text)]" /> UPI
                  </span>
                </label>

                <label className="p-2.5 rounded-xl bg-[var(--surface-200)] border border-[var(--card-border)] flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={adPaymentImps}
                    onChange={(e) => setAdPaymentImps(e.target.checked)}
                    className="rounded accent-blue-500 cursor-pointer"
                  />
                  <span className="font-bold flex items-center gap-1">
                    <Building2 className="w-3.5 h-3.5 text-blue-400" /> IMPS Bank
                  </span>
                </label>
              </div>
            </div>

            {/* UPI Details Input (if UPI selected) */}
            {adPaymentUpi && (
              <div className="space-y-1 p-2.5 rounded-xl bg-[var(--accent-soft)] border border-[var(--accent-border)]">
                <label className="font-semibold text-[var(--brand-text)] text-[11px] flex items-center gap-1">
                  <Smartphone className="w-3 h-3" /> Your UPI ID / VPA
                </label>
                <input
                  type="text"
                  placeholder="username@okhdfcbank"
                  value={adUpiId}
                  onChange={(e) => setAdUpiId(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-lg bg-[var(--surface-100)] border border-[var(--card-border)] text-xs text-[var(--text-main)] focus:outline-none focus:border-neutral-500"
                />
              </div>
            )}

            {/* IMPS Details Input (if IMPS selected) */}
            {adPaymentImps && (
              <div className="space-y-2 p-2.5 rounded-xl bg-blue-500/5 border border-blue-500/20">
                <label className="font-semibold text-blue-400 text-[11px] flex items-center gap-1">
                  <Building2 className="w-3 h-3" /> Bank Transfer Account Details
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  <input
                    type="text"
                    placeholder="Bank Name (e.g. HDFC)"
                    value={adBankName}
                    onChange={(e) => setAdBankName(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--surface-100)] border border-[var(--card-border)] text-xs text-[var(--text-main)] focus:outline-none focus:border-neutral-500"
                  />
                  <input
                    type="text"
                    placeholder="Account Holder"
                    value={adAccountHolder}
                    onChange={(e) => setAdAccountHolder(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--surface-100)] border border-[var(--card-border)] text-xs text-[var(--text-main)] focus:outline-none focus:border-neutral-500"
                  />
                  <input
                    type="text"
                    placeholder="Account Number"
                    value={adAccountNumber}
                    onChange={(e) => setAdAccountNumber(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--surface-100)] border border-[var(--card-border)] text-xs text-[var(--text-main)] font-mono focus:outline-none focus:border-neutral-500"
                  />
                  <input
                    type="text"
                    placeholder="IFSC Code"
                    value={adIfsc}
                    onChange={(e) => setAdIfsc(e.target.value.toUpperCase())}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--surface-100)] border border-[var(--card-border)] text-xs text-[var(--text-main)] font-mono uppercase focus:outline-none focus:border-neutral-500"
                  />
                </div>
              </div>
            )}

            {/* Terms */}
            <div className="space-y-1">
              <label className="font-semibold text-[var(--surface-500)]">Terms / Notes</label>
              <input
                type="text"
                value={adTerms}
                onChange={(e) => setAdTerms(e.target.value)}
                className="w-full px-3 py-1.5 rounded-xl bg-[var(--surface-200)] border border-[var(--card-border)] text-xs text-[var(--text-main)] focus:outline-none focus:border-neutral-500"
              />
            </div>

            <button
              type="submit"
              disabled={isAdOverBalance || !parseFloat(adAmount)}
              className={`w-full py-3.5 rounded-full text-white font-heading font-extrabold text-sm shadow-lg flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-98 disabled:opacity-50 disabled:cursor-not-allowed ${
                adSide === 'sell'
                  ? 'bg-rose-500 hover:bg-rose-600 shadow-rose-500/25'
                  : 'btn-primary-pill'
              }`}
            >
              <Store className="w-4 h-4" />
              <span>Publish {adSide === 'sell' ? 'Sell' : 'Buy'} Ad to Marketplace</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
