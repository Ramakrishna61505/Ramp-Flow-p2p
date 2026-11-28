'use client';

import React, { useState } from 'react';
import { RampFlowIcon } from './RampFlowLogo';
import { Zap, X, ShieldCheck, Lock, Phone, ArrowRight, UserCheck } from 'lucide-react';
import { AuthUser } from '@/lib/useAuth';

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
  const [activeTab, setActiveTab] = useState<'signin' | 'signup'>('signin');
  const [handleOrPhone, setHandleOrPhone] = useState('crow_trader');
  const [otpCode, setOtpCode] = useState('482910');
  const [signUpHandle, setSignUpHandle] = useState('');
  const [signUpPhone, setSignUpPhone] = useState('');
  const [signUpUpi, setSignUpUpi] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSignIn = (e: React.FormEvent) => {
    e.preventDefault();
    if (!handleOrPhone.trim()) {
      setErrorMessage('Please enter your mobile number, email, or wallet handle.');
      return;
    }
    const cleanHandle = handleOrPhone.trim().replace(/^@/, '');
    const user: AuthUser = {
      walletName: cleanHandle,
      displayName: cleanHandle.toUpperCase(),
      phone: '+91 98765 43210',
      email: `${cleanHandle}@crowlink.in`,
      upiId: `${cleanHandle}@icici`,
      kycStatus: 'VERIFIED',
    };
    try {
      localStorage.setItem('crow_auth_user', JSON.stringify(user));
    } catch {}
    onSuccess(user);
    onClose();
  };

  const handleSignUp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!signUpHandle.trim()) {
      setErrorMessage('Please choose a wallet handle.');
      return;
    }
    const cleanHandle = signUpHandle.trim().replace(/^@/, '');
    const user: AuthUser = {
      walletName: cleanHandle,
      displayName: cleanHandle.toUpperCase(),
      phone: signUpPhone.trim() || '+91 98765 43210',
      email: `${cleanHandle}@crowlink.in`,
      upiId: signUpUpi.trim() || `${cleanHandle}@upi`,
      kycStatus: 'VERIFIED',
    };
    try {
      localStorage.setItem('crow_auth_user', JSON.stringify(user));
    } catch {}
    onSuccess(user);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4 transition-opacity animate-in fade-in duration-200"
      onClick={onClose}
      onKeyDown={(e) => e.key === 'Escape' && onClose()}
      role="dialog"
      aria-modal="true"
      tabIndex={-1}
    >
      <div
        className="w-full sm:max-w-md bg-[var(--surface-100)] rounded-t-3xl sm:rounded-3xl border border-[var(--card-border)] shadow-2xl flex flex-col max-h-[90vh] overflow-hidden transition-transform animate-in slide-in-from-bottom sm:zoom-in-95 duration-250"
        onClick={(e) => e.stopPropagation()}
        role="document"
      >
        {/* Mobile Pull Bar */}
        <div className="sm:hidden w-full flex justify-center pt-2.5 pb-1">
          <div className="w-10 h-1 rounded-full bg-[var(--surface-400)]/60" />
        </div>

        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--card-border)]">
          <div className="flex items-center gap-2.5">
            <div className="flex items-center justify-center">
              <RampFlowIcon className="w-8 h-8" />
            </div>
            <div>
              <h3 className="font-heading font-extrabold text-base text-[var(--text-main)]">
                {activeTab === 'signin' ? 'Sign In to RAMP-FLOW' : 'Create RAMP-FLOW Account'}
              </h3>
              <p className="text-[11px] text-[var(--surface-500)]">
                Institutional P2P Protocol (India)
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

        {/* Pending Order Notice Banner */}
        {pendingOrder && (
          <div className="mx-6 mt-4 p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-between text-xs">
            <div className="space-y-0.5">
              <span className="text-[10px] uppercase font-extrabold text-emerald-400 tracking-wider">
                Pending Trade Execution
              </span>
              <div className="font-heading font-extrabold text-sm text-[var(--text-main)]">
                {pendingOrder.fiatSymbol}
                {pendingOrder.fiatAmount.toLocaleString()} → {pendingOrder.cryptoAmount.toFixed(2)}{' '}
                {pendingOrder.cryptoCode}
              </div>
            </div>
            <span className="text-[11px] font-bold text-emerald-400 bg-emerald-500/20 px-2 py-0.5 rounded-md">
              {pendingOrder.mode === 'buy' ? 'Buy Order' : 'Sell Order'}
            </span>
          </div>
        )}

        {/* Segmented Auth Tabs */}
        <div className="px-6 pt-4">
          <div className="grid grid-cols-2 p-1 rounded-xl bg-[var(--surface-200)] border border-[var(--card-border)] text-xs font-bold">
            <button
              type="button"
              onClick={() => {
                setActiveTab('signin');
                setErrorMessage(null);
              }}
              className={`py-2 rounded-lg transition-all ${
                activeTab === 'signin'
                  ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/25'
                  : 'text-[var(--surface-500)] hover:text-[var(--text-main)]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('signup');
                setErrorMessage(null);
              }}
              className={`py-2 rounded-lg transition-all ${
                activeTab === 'signup'
                  ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/25'
                  : 'text-[var(--surface-500)] hover:text-[var(--text-main)]'
              }`}
            >
              Create Account
            </button>
          </div>
        </div>

        {/* Error message */}
        {errorMessage && (
          <div className="mx-6 mt-3 p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs font-semibold">
            {errorMessage}
          </div>
        )}

        {/* Form Body */}
        <div className="p-6 space-y-4 overflow-y-auto">
          {activeTab === 'signin' ? (
            <form onSubmit={handleSignIn} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-[var(--surface-500)] mb-1.5">
                  Mobile Number / Email / Wallet Handle
                </label>
                <div className="relative flex items-center bg-[var(--surface-200)] border border-[var(--card-border)] focus-within:border-emerald-500 rounded-xl px-3.5 py-2.5 transition-colors">
                  <UserCheck className="w-4 h-4 text-[var(--surface-500)] mr-2 shrink-0" />
                  <input
                    type="text"
                    value={handleOrPhone}
                    onChange={(e) => setHandleOrPhone(e.target.value)}
                    placeholder="e.g. crow_trader or +91 9876543210"
                    className="w-full bg-transparent text-sm text-[var(--text-main)] focus:outline-none"
                    autoFocus
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-[var(--surface-500)]">
                    Instant OTP / Security Code
                  </label>
                  <span className="text-[11px] text-emerald-500 font-bold cursor-pointer hover:underline">
                    Resend Code
                  </span>
                </div>
                <div className="relative flex items-center bg-[var(--surface-200)] border border-[var(--card-border)] focus-within:border-emerald-500 rounded-xl px-3.5 py-2.5 transition-colors">
                  <Lock className="w-4 h-4 text-[var(--surface-500)] mr-2 shrink-0" />
                  <input
                    type="text"
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value)}
                    placeholder="6-digit code"
                    maxLength={6}
                    className="w-full bg-transparent text-sm font-mono tracking-widest text-[var(--text-main)] focus:outline-none"
                  />
                  <span className="text-[10px] bg-emerald-500/20 text-emerald-400 font-bold px-2 py-0.5 rounded">
                    Auto-Verified
                  </span>
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 font-heading font-extrabold text-sm text-white shadow-lg shadow-emerald-500/25 transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>Sign In & Continue Trade</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              {/* Fast 1-Click Demo Login */}
              <div className="pt-2 text-center">
                <button
                  type="button"
                  onClick={() => {
                    const user = {
                      walletName: 'crow_trader',
                      displayName: 'CROW_TRADER',
                      phone: '+91 98765 43210',
                      email: 'trader@crowlink.in',
                      upiId: 'crowlink@icici',
                      kycStatus: 'VERIFIED' as const,
                    };
                    try {
                      localStorage.setItem('crow_auth_user', JSON.stringify(user));
                    } catch {}
                    onSuccess(user);
                    onClose();
                  }}
                  className="text-xs font-bold text-emerald-400 hover:text-emerald-300 underline transition-colors"
                >
                  ⚡ One-Click Sign In as @crow_trader
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleSignUp} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-[var(--surface-500)] mb-1.5">
                  Choose Unique Wallet Handle
                </label>
                <div className="relative flex items-center bg-[var(--surface-200)] border border-[var(--card-border)] focus-within:border-emerald-500 rounded-xl px-3.5 py-2.5 transition-colors">
                  <span className="text-emerald-500 font-bold mr-1">@</span>
                  <input
                    type="text"
                    value={signUpHandle}
                    onChange={(e) => setSignUpHandle(e.target.value)}
                    placeholder="e.g. rahul_crypto"
                    className="w-full bg-transparent text-sm text-[var(--text-main)] focus:outline-none"
                    autoFocus
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--surface-500)] mb-1.5">
                  Indian Mobile Number (+91)
                </label>
                <div className="relative flex items-center bg-[var(--surface-200)] border border-[var(--card-border)] focus-within:border-emerald-500 rounded-xl px-3.5 py-2.5 transition-colors">
                  <Phone className="w-4 h-4 text-[var(--surface-500)] mr-2 shrink-0" />
                  <input
                    type="tel"
                    value={signUpPhone}
                    onChange={(e) => setSignUpPhone(e.target.value)}
                    placeholder="98765 43210"
                    className="w-full bg-transparent text-sm text-[var(--text-main)] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--surface-500)] mb-1.5">
                  Primary UPI ID for INR Settlements
                </label>
                <div className="relative flex items-center bg-[var(--surface-200)] border border-[var(--card-border)] focus-within:border-emerald-500 rounded-xl px-3.5 py-2.5 transition-colors">
                  <Zap className="w-4 h-4 text-emerald-500 mr-2 shrink-0" />
                  <input
                    type="text"
                    value={signUpUpi}
                    onChange={(e) => setSignUpUpi(e.target.value)}
                    placeholder="e.g. rahul@okaxis"
                    className="w-full bg-transparent text-sm text-[var(--text-main)] focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 font-heading font-extrabold text-sm text-white shadow-lg shadow-emerald-500/25 transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>Create Account & Enter Main App</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}

          {/* Footer Security Badges */}
          <div className="pt-2 flex items-center justify-center gap-2 text-[10px] text-[var(--surface-500)] font-medium">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
            <span>256-Bit Encrypted Custodial Session · VASP Verified</span>
          </div>
        </div>
      </div>
    </div>
  );
}
