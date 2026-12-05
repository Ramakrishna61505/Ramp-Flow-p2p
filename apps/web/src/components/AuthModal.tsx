'use client';

import { RampFlowIcon } from './RampFlowLogo';
import { X } from 'lucide-react';
import { AuthForm } from './AuthForm';
import type { AuthUser } from '@/lib/useAuth';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (user: AuthUser) => void;
  pendingOrder?: {
    mode: 'buy' | 'sell';
    fiatAmount: number;
    cryptoAmount: number;
    cryptoCode: string;
    fiatSymbol: string;
  } | null;
}

export function AuthModal({ isOpen, onClose, onSuccess, pendingOrder }: AuthModalProps) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4 transition-opacity animate-in fade-in duration-200"
      onClick={onClose}
      onKeyDown={(event) => event.key === 'Escape' && onClose()}
      role="dialog"
      aria-modal="true"
      tabIndex={-1}
    >
      <div
        className="w-full sm:max-w-md glass-card rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden transition-transform animate-in slide-in-from-bottom sm:zoom-in-95 duration-250"
        onClick={(event) => event.stopPropagation()}
        role="document"
      >
        <div className="sm:hidden w-full flex justify-center pt-2.5 pb-1">
          <div className="w-10 h-1 rounded-full bg-[var(--surface-400)]/60" />
        </div>

        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--card-border)]">
          <div className="flex items-center gap-2.5">
            <RampFlowIcon className="w-8 h-8" />
            <div>
              <h3 className="font-heading font-extrabold text-base text-[var(--text-main)]">
                Sign in to RAMP-FLOW
              </h3>
              <p className="text-[11px] text-[var(--surface-500)]">
                Email-verified account access
              </p>
            </div>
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

        {pendingOrder && (
          <div className="mx-6 mt-4 p-3 rounded-2xl bg-[var(--accent-soft)] border border-[var(--accent-border)] flex items-center justify-between text-xs">
            <div className="space-y-0.5">
              <span className="text-[10px] uppercase font-extrabold text-[var(--brand-text)] tracking-wider">
                Pending Trade Intent
              </span>
              <div className="font-heading font-extrabold text-sm text-[var(--text-main)] tabular-nums">
                {pendingOrder.fiatSymbol}
                {pendingOrder.fiatAmount.toLocaleString()} → {pendingOrder.cryptoAmount.toFixed(2)}{' '}
                {pendingOrder.cryptoCode}
              </div>
            </div>
            <span className="text-[11px] font-bold text-[var(--brand-text)] bg-[var(--accent-soft)] border border-[var(--accent-border)] px-2 py-0.5 rounded-md">
              {pendingOrder.mode === 'buy' ? 'Buy' : 'Sell'}
            </span>
          </div>
        )}

        <div className="p-6 overflow-y-auto">
          <AuthForm
            buttonLabel="Verify and continue"
            onSuccess={(user) => {
              onSuccess(user);
              onClose();
            }}
          />
        </div>
      </div>
    </div>
  );
}
