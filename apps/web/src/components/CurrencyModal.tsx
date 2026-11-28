'use client';

import React, { useState, useMemo } from 'react';
import { Search, X } from 'lucide-react';
import { FiatCurrency, CryptoToken } from '@/lib/types';
import { FIAT_CURRENCIES, CRYPTO_TOKENS } from '@/lib/data';

interface CurrencyModalProps {
  isOpen: boolean;
  mode: 'fiat' | 'crypto';
  selectedFiat: FiatCurrency;
  selectedCrypto: CryptoToken;
  onSelectFiat: (fiat: FiatCurrency) => void;
  onSelectCrypto: (crypto: CryptoToken) => void;
  onSelectNetwork: (networkId: string) => void;
  onClose: () => void;
}

export function CurrencyModal({
  isOpen,
  mode,
  selectedFiat,
  selectedCrypto,
  onSelectFiat,
  onSelectCrypto,
  onSelectNetwork,
  onClose,
}: CurrencyModalProps) {
  const [searchQuery, setSearchQuery] = useState('');

  const filteredFiats = useMemo(() => {
    return FIAT_CURRENCIES.filter(
      (f) =>
        f.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
        f.name.toLowerCase().includes(searchQuery.toLowerCase()),
    );
  }, [searchQuery]);

  const filteredCryptos = useMemo(() => {
    return CRYPTO_TOKENS.filter(
      (c) =>
        c.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.name.toLowerCase().includes(searchQuery.toLowerCase()),
    );
  }, [searchQuery]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 transition-opacity animate-in fade-in duration-200"
      onClick={onClose}
      onKeyDown={(e) => e.key === 'Escape' && onClose()}
      role="dialog"
      aria-modal="true"
      tabIndex={-1}
    >
      <div
        className="w-full sm:max-w-md bg-[var(--surface-100)] rounded-t-2xl sm:rounded-2xl border border-[var(--card-border)] shadow-2xl flex flex-col max-h-[85vh] sm:max-h-[640px] overflow-hidden transition-transform animate-in slide-in-from-bottom sm:zoom-in-95 duration-250"
        onClick={(e) => e.stopPropagation()}
        role="document"
      >
        {/* Mobile Pull Bar */}
        <div className="sm:hidden w-full flex justify-center pt-2.5 pb-1">
          <div className="w-10 h-1 rounded-full bg-[var(--surface-400)]/60" />
        </div>

        {/* Modal Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[var(--card-border)]">
          <div>
            <h3 className="font-heading font-bold text-base text-[var(--text-main)]">
              {mode === 'fiat' ? 'Payment Currency (India)' : 'Select Cryptocurrency'}
            </h3>
            <p className="text-xs text-[var(--surface-500)]">
              {mode === 'fiat'
                ? 'Dedicated INR settlement via Instant UPI & IMPS'
                : 'Choose asset & preferred network'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[var(--surface-500)] hover:text-[var(--text-main)] hover:bg-[var(--surface-200)] transition-colors"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Search Bar */}
        <div className="p-4 pb-2">
          <div className="relative flex items-center bg-[var(--surface-200)] rounded-xl border border-[var(--card-border)] px-3 py-2.5">
            <Search className="w-4 h-4 text-[var(--surface-500)] mr-2 shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                mode === 'fiat' ? 'Search fiat (INR)...' : 'Search crypto (USDT, USDC)...'
              }
              className="w-full bg-transparent text-sm text-[var(--text-main)] placeholder-[var(--surface-500)] focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="text-xs text-[var(--surface-500)] hover:text-[var(--text-main)]"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        {/* List Content */}
        <div className="flex-1 overflow-y-auto px-3 py-2 space-y-1">
          {mode === 'fiat'
            ? filteredFiats.map((fiat) => {
                const isSelected = selectedFiat.code === fiat.code;
                return (
                  <button
                    key={fiat.code}
                    type="button"
                    onClick={() => {
                      onSelectFiat(fiat);
                      onClose();
                    }}
                    className={`w-full flex items-center justify-between p-3 rounded-xl transition-colors hover:bg-[var(--surface-200)] ${
                      isSelected
                        ? 'bg-emerald-500/10 border border-emerald-500/30'
                        : 'border border-transparent'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span className="w-8 h-8 rounded-full overflow-hidden inline-flex items-center justify-center border border-white/20 shrink-0 shadow-xs">
                        <svg viewBox="0 0 640 480" className="w-full h-full object-cover">
                          <path fill="#FF9933" d="M0 0h640v160H0z" />
                          <path fill="#FFFFFF" d="M0 160h640v160H0z" />
                          <path fill="#138808" d="M0 320h640v160H0z" />
                          <circle cx="320" cy="240" r="40" fill="#000080" />
                          <circle cx="320" cy="240" r="32" fill="#FFFFFF" />
                          <circle cx="320" cy="240" r="8" fill="#000080" />
                        </svg>
                      </span>
                      <div className="text-left">
                        <div className="font-bold text-sm text-[var(--text-main)] flex items-center gap-1.5">
                          {fiat.code}
                          <span className="text-xs font-normal text-[var(--surface-500)]">
                            ({fiat.symbol})
                          </span>
                          <span className="text-[10px] bg-emerald-500/10 text-emerald-400 px-1.5 py-0.5 rounded font-medium border border-emerald-500/20">
                            Instant UPI / IMPS
                          </span>
                        </div>
                        <div className="text-xs text-[var(--surface-500)]">
                          {fiat.name} • Instant Rails
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-xs font-medium text-[var(--surface-500)]">
                        Limits: {fiat.symbol}
                        {fiat.min.toLocaleString()} - {fiat.symbol}
                        {fiat.max.toLocaleString()}
                      </div>
                      {isSelected && (
                        <span className="text-xs text-emerald-500 font-bold">
                          Selected (Default)
                        </span>
                      )}
                    </div>
                  </button>
                );
              })
            : filteredCryptos.map((crypto) => {
                const isSelected = selectedCrypto.code === crypto.code;
                return (
                  <div
                    key={crypto.code}
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      onSelectCrypto(crypto);
                      onClose();
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        onSelectCrypto(crypto);
                        onClose();
                      }
                    }}
                    className={`w-full flex flex-col p-3 rounded-xl transition-colors hover:bg-[var(--surface-200)] cursor-pointer ${
                      isSelected
                        ? 'bg-emerald-500/10 border border-emerald-500/30'
                        : 'border border-transparent'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <img
                          src={crypto.logo}
                          alt={crypto.name}
                          className="w-8 h-8 rounded-full bg-slate-800 p-0.5 object-cover"
                        />
                        <div className="text-left">
                          <div className="font-bold text-sm text-[var(--text-main)] flex items-center gap-1.5">
                            {crypto.code}
                            {isSelected && (
                              <span className="text-[10px] px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-500 font-semibold">
                                Active
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-[var(--surface-500)]">{crypto.name}</div>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-sm font-semibold text-[var(--text-main)]">
                          ${crypto.priceUSD.toLocaleString()}
                        </div>
                      </div>
                    </div>

                    {/* Network selection chips */}
                    {crypto.networks && crypto.networks.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 mt-2.5 pt-2 border-t border-[var(--card-border)]/50">
                        <span className="text-[10px] uppercase font-semibold text-[var(--surface-500)] mr-1">
                          Network:
                        </span>
                        {crypto.networks.map((net) => {
                          const isNetActive =
                            isSelected && selectedCrypto.selectedNetwork === net.id;
                          return (
                            <button
                              key={net.id}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onSelectNetwork(net.id);
                              }}
                              className={`text-[11px] px-2 py-0.5 rounded-md font-medium transition-colors ${
                                isNetActive
                                  ? 'bg-emerald-500 text-white font-bold'
                                  : 'bg-[var(--surface-300)] text-[var(--surface-600)] dark:text-[var(--surface-700)] hover:bg-[var(--surface-400)]'
                              }`}
                            >
                              {net.shortName}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-[var(--card-border)] bg-[var(--surface-200)]/40 text-[11px] text-[var(--surface-500)] flex items-center justify-between">
          <span>Instant liquidity across 75+ global regions</span>
          <span className="text-emerald-500 font-medium">SSL Encrypted</span>
        </div>
      </div>
    </div>
  );
}
