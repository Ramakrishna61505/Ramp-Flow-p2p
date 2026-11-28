'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { RampFlowLogo, RampFlowIcon } from '@/components/RampFlowLogo';
import { Zap, ShieldCheck, Lock, Phone, UserCheck, ArrowRight, ArrowLeft } from 'lucide-react';
import { NavigationProgress } from '@/components/NavigationProgress';
import { useAuth } from '@/lib/useAuth';

function AuthContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { isAuthenticated, signIn, signUp } = useAuth();

  const redirectUrl = searchParams.get('redirect') || '/app';
  const initialMode = searchParams.get('mode') || 'buy';
  const initialAmount = searchParams.get('amount');
  const initialAsset = searchParams.get('asset') || 'USDT';
  const tabParam = searchParams.get('tab');

  const [activeTab, setActiveTab] = useState<'signin' | 'signup'>(
    tabParam === 'signup' ? 'signup' : 'signin',
  );
  const [handleOrPhone, setHandleOrPhone] = useState('crow_trader');
  const [otpCode, setOtpCode] = useState('482910');
  const [signUpHandle, setSignUpHandle] = useState('');
  const [signUpPhone, setSignUpPhone] = useState('');
  const [signUpUpi, setSignUpUpi] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // If already authenticated and visiting auth, redirect directly to main app
  useEffect(() => {
    if (isAuthenticated) {
      setIsSubmitting(true);
      const target = initialAmount
        ? `${redirectUrl}?mode=${initialMode}&amount=${initialAmount}&asset=${initialAsset}&checkout=true`
        : redirectUrl;
      const t = setTimeout(() => router.push(target), 300);
      return () => clearTimeout(t);
    }
  }, [isAuthenticated, redirectUrl, initialAmount, initialMode, initialAsset, router]);

  const handleSignIn = (e: React.FormEvent) => {
    e.preventDefault();
    if (!handleOrPhone.trim()) {
      setErrorMessage('Please enter your mobile number, email, or wallet handle.');
      return;
    }
    setIsSubmitting(true);
    signIn(handleOrPhone);
    const target = initialAmount
      ? `${redirectUrl}?mode=${initialMode}&amount=${initialAmount}&asset=${initialAsset}&checkout=true`
      : redirectUrl;
    setTimeout(() => router.push(target), 300);
  };

  const handleSignUp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!signUpHandle.trim()) {
      setErrorMessage('Please choose a wallet handle.');
      return;
    }
    setIsSubmitting(true);
    signUp({
      walletName: signUpHandle,
      phone: signUpPhone,
      upiId: signUpUpi,
    });
    const target = initialAmount
      ? `${redirectUrl}?mode=${initialMode}&amount=${initialAmount}&asset=${initialAsset}&checkout=true`
      : redirectUrl;
    setTimeout(() => router.push(target), 300);
  };

  const handleInstantDemoLogin = () => {
    setIsSubmitting(true);
    signIn('crow_trader');
    const target = initialAmount
      ? `${redirectUrl}?mode=${initialMode}&amount=${initialAmount}&asset=${initialAsset}&checkout=true`
      : redirectUrl;
    setTimeout(() => router.push(target), 300);
  };

  return (
    <div className="min-h-screen w-full bg-[var(--bg-page)] text-[var(--text-main)] flex flex-col justify-between relative selection:bg-emerald-500 selection:text-white">
      <NavigationProgress isLoading={isSubmitting} message="Authenticating & Launching App..." />
      {/* Background ambient mesh */}
      <div className="fixed inset-0 pointer-events-none ambient-glow z-0" />
      <div className="fixed inset-0 pointer-events-none ambient-grid z-0 opacity-40" />
      <div className="fixed -top-40 left-1/4 w-[500px] h-[500px] rounded-full bg-emerald-500/10 blur-[130px] pointer-events-none z-0" />

      {/* Header with back link */}
      <header className="relative z-10 w-full border-b border-[var(--card-border)] bg-[var(--surface-100)]/80 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5 hover:opacity-90 transition-opacity">
            <RampFlowLogo size="sm" />
          </Link>

          <Link
            href="/"
            className="flex items-center gap-1.5 text-xs font-semibold text-[var(--surface-500)] hover:text-[var(--text-main)] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Landing Page</span>
          </Link>
        </div>
      </header>

      {/* Main Centered Auth Card */}
      <main className="relative z-10 flex-1 flex items-center justify-center p-4 py-10">
        <div className="w-full max-w-md bg-[var(--surface-100)] rounded-3xl border border-[var(--card-border)] shadow-2xl overflow-hidden p-6 sm:p-8 space-y-5 animate-in fade-in zoom-in-95 duration-200">
          {/* Card Title */}
          <div className="text-center space-y-1.5">
            <div className="mx-auto flex items-center justify-center mb-3">
              <RampFlowIcon className="w-14 h-14" />
            </div>
            <h1 className="font-heading font-extrabold text-2xl text-[var(--text-main)] tracking-tight">
              {activeTab === 'signin' ? 'Sign In to RAMP-FLOW' : 'Create RAMP-FLOW Account'}
            </h1>
            <p className="text-xs text-[var(--surface-500)]">
              Institutional P2P Protocol for India (INR)
            </p>
          </div>

          {/* Pending Order Notice if redirected from Trade */}
          {initialAmount && (
            <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-between text-xs">
              <div className="space-y-0.5">
                <span className="text-[10px] uppercase font-extrabold text-emerald-400 tracking-wider">
                  Pending Order Reserved
                </span>
                <div className="font-heading font-extrabold text-sm text-[var(--text-main)]">
                  ₹{Number(initialAmount).toLocaleString()} ·{' '}
                  {initialMode === 'buy' ? 'Buy' : 'Sell'} {initialAsset}
                </div>
              </div>
              <span className="text-[11px] font-bold text-emerald-400 bg-emerald-500/20 px-2 py-0.5 rounded-md">
                Active Intent
              </span>
            </div>
          )}

          {/* Segmented Auth Tabs */}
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

          {/* Error Message */}
          {errorMessage && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs font-semibold">
              {errorMessage}
            </div>
          )}

          {/* Form */}
          {activeTab === 'signin' ? (
            <form onSubmit={handleSignIn} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[var(--surface-500)] mb-1.5">
                  Mobile Number / Email / Wallet Handle
                </label>
                <div className="relative flex items-center bg-[var(--surface-200)] border border-[var(--card-border)] focus-within:border-emerald-500 rounded-xl px-3.5 py-3 transition-colors">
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
                <div className="relative flex items-center bg-[var(--surface-200)] border border-[var(--card-border)] focus-within:border-emerald-500 rounded-xl px-3.5 py-3 transition-colors">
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
                className="w-full py-4 rounded-xl bg-emerald-500 hover:bg-emerald-600 font-heading font-extrabold text-sm text-white shadow-lg shadow-emerald-500/25 transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99]"
              >
                <span>Sign In & Enter Main App</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              {/* Instant 1-Click Demo Login */}
              <div className="pt-2 text-center">
                <button
                  type="button"
                  onClick={handleInstantDemoLogin}
                  className="text-xs font-bold text-emerald-400 hover:text-emerald-300 underline transition-colors"
                >
                  ⚡ One-Click Sign In as @crow_trader
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleSignUp} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[var(--surface-500)] mb-1.5">
                  Choose Unique Wallet Handle
                </label>
                <div className="relative flex items-center bg-[var(--surface-200)] border border-[var(--card-border)] focus-within:border-emerald-500 rounded-xl px-3.5 py-3 transition-colors">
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
                <div className="relative flex items-center bg-[var(--surface-200)] border border-[var(--card-border)] focus-within:border-emerald-500 rounded-xl px-3.5 py-3 transition-colors">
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
                <div className="relative flex items-center bg-[var(--surface-200)] border border-[var(--card-border)] focus-within:border-emerald-500 rounded-xl px-3.5 py-3 transition-colors">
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
                className="w-full py-4 rounded-xl bg-emerald-500 hover:bg-emerald-600 font-heading font-extrabold text-sm text-white shadow-lg shadow-emerald-500/25 transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99]"
              >
                <span>Create Account & Enter Main App</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}

          {/* Compliance & Security Assurance */}
          <div className="pt-2 flex items-center justify-center gap-2 text-[11px] text-[var(--surface-500)] font-medium">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
            <span>256-Bit Encrypted Custodial Session · VASP Verified</span>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="relative z-10 border-t border-[var(--card-border)] bg-[var(--surface-100)] py-4 text-center text-xs text-[var(--surface-500)]">
        © 2026 Crow-Link Protocol. All rights reserved.
      </footer>
    </div>
  );
}

export default function AuthPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[var(--bg-page)]" />}>
      <AuthContent />
    </Suspense>
  );
}
