'use client';

import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { QuoteCalculation, FiatCurrency, CryptoToken } from '@/lib/types';

interface FeeAccordionProps {
  quote: QuoteCalculation;
  fiat: FiatCurrency;
  crypto: CryptoToken;
  timerSeconds?: number;
}

export function FeeAccordion({ quote, fiat, crypto, timerSeconds = 15 }: FeeAccordionProps) {
  const [isOpen, setIsOpen] = useState(false);

  // Exact crypto amounts calculated from unit exchange rate
  const networkFeeCrypto = quote.unitRate > 0 ? quote.networkFee / quote.unitRate : 0;
  const platformFeeCrypto = quote.unitRate > 0 ? quote.gatewayFee / quote.unitRate : 0;

  const formatCryptoFee = (amount: number) => {
    if (amount <= 0) return `0.00 ${crypto.code}`;
    if (amount < 0.01) return `${amount.toFixed(4)} ${crypto.code}`;
    return `${amount.toFixed(2)} ${crypto.code}`;
  };

  return (
    <div className="rounded-xl border border-[var(--card-border)] bg-[var(--surface-200)]/60 overflow-hidden transition-all duration-300">
      {/* Accordion Header */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-[var(--surface-200)] transition-colors focus:outline-none"
        aria-expanded={isOpen}
      >
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-[var(--surface-500)]">
            Fee Summary
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-[var(--text-main)]">
            {fiat.symbol}
            {quote.totalPayable.toLocaleString(undefined, {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}
          </span>
          <ChevronDown
            className={`w-4 h-4 text-[var(--surface-500)] transition-transform duration-300 ${
              isOpen ? 'rotate-180' : ''
            }`}
          />
        </div>
      </button>

      {/* Accordion Body */}
      {isOpen && (
        <div className="px-4 pb-4 pt-1 space-y-2.5 text-xs text-[var(--surface-600)] dark:text-[var(--surface-700)] border-t border-[var(--card-border)]/50 animate-in fade-in duration-200">
          {/* Exchange Rate */}
          <div className="flex items-center justify-between py-1">
            <span>Unit Exchange Rate</span>
            <span className="font-medium text-[var(--text-main)]">
              1 {crypto.code} ≈ {fiat.symbol}
              {quote.unitRate.toLocaleString(undefined, {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </span>
          </div>

          {/* Network / Gas Fee */}
          <div className="flex items-center justify-between py-1" data-testid="networkFeeRow">
            <div className="flex items-center gap-1">
              <span>Network / Blockchain Fee</span>
              <span
                className="text-[10px] text-[var(--surface-500)]"
                data-testid="networkCoinCodeFee"
              >
                (gas & validator)
              </span>
            </div>
            <div className="text-right">
              <span className="font-medium text-[var(--text-main)] block leading-tight" data-testid="networkFee">
                {formatCryptoFee(networkFeeCrypto)}
              </span>
              <span className="text-[10px] text-[var(--surface-500)] block font-mono">
                (~{fiat.symbol}{quote.networkFee.toFixed(2)})
              </span>
            </div>
          </div>

          {/* Processing / Platform fee */}
          <div className="flex items-center justify-between py-1" data-testid="platformFeeRow">
            <span>Processing/Platform fee</span>
            <div className="text-right">
              <span className="font-medium text-[var(--text-main)] block leading-tight" data-testid="platformFee">
                {formatCryptoFee(platformFeeCrypto)}
              </span>
              <span className="text-[10px] text-[var(--surface-500)] block font-mono">
                (~{fiat.symbol}{quote.gatewayFee.toFixed(2)})
              </span>
            </div>
          </div>

          {/* Dashed Line */}
          <div className="border-t border-dashed border-[var(--card-border)] my-2" />

          {/* Total Payable */}
          <div className="flex items-center justify-between font-bold text-sm text-[var(--text-main)] pt-0.5">
            <span>Total Amount Payable</span>
            <span className="text-[var(--brand-text)] font-mono tabular-nums text-base" data-testid="totalFee">
              {fiat.symbol}
              {quote.totalPayable.toLocaleString(undefined, {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </span>
          </div>

          {/* Timer Note */}
          <div className="flex items-center justify-between text-[11px] text-[var(--surface-500)] pt-1">
            <span className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[#10B981] animate-ping" />
              Rate lock window
            </span>
            <span className="font-mono text-[var(--brand-text)] font-semibold">↻ {timerSeconds}s</span>
          </div>
        </div>
      )}
    </div>
  );
}
