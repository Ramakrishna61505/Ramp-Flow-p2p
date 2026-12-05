'use client';

import { useEffect, useState } from 'react';
import { ArrowRight, AtSign, Lock, Mail } from 'lucide-react';
import { useAuth, type AuthUser } from '@/lib/useAuth';

interface AuthFormProps {
  onSuccess: (user: AuthUser) => void;
  buttonLabel?: string;
}

type AuthTab = 'signin' | 'signup';
type AuthStep = 'request' | 'verify' | 'profile';

export function AuthForm({ onSuccess, buttonLabel = 'Continue' }: AuthFormProps) {
  const { user, isAuthenticated, sendEmailOtp, verifyEmailOtp, claimWalletName } = useAuth();
  const [activeTab, setActiveTab] = useState<AuthTab>('signin');
  const [step, setStep] = useState<AuthStep>(() =>
    isAuthenticated && user && !user.walletNameInitialized ? 'profile' : 'request',
  );
  const [email, setEmail] = useState('');
  const [walletName, setWalletName] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isAuthenticated && user && !user.walletNameInitialized) {
      setStep('profile');
    }
  }, [isAuthenticated, user]);

  const requestOtp = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);
    setMessage(null);
    setIsSubmitting(true);

    try {
      const result = await sendEmailOtp(email, activeTab === 'signup');
      if (!result.ok) {
        setErrorMessage(result.error.message);
        return;
      }

      setStep('verify');
      setMessage(
        'A one-time code was sent. For local testing, check Supabase Mailpit at http://127.0.0.1:54324.',
      );
    } catch (error: unknown) {
      setErrorMessage(error instanceof Error ? error.message : 'Unable to send an email code.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const verifyOtp = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);
    setMessage(null);
    setIsSubmitting(true);

    try {
      const result = await verifyEmailOtp(email, otpCode);
      if (!result.ok) {
        setErrorMessage(result.error.message);
        return;
      }

      if (result.data.walletNameInitialized) {
        onSuccess(result.data);
        return;
      }

      setStep('profile');
      setMessage('Email verified. Choose a unique wallet name to finish setting up your account.');
    } catch (error: unknown) {
      setErrorMessage(error instanceof Error ? error.message : 'Unable to verify the email code.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const finishProfile = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);
    setMessage(null);
    setIsSubmitting(true);

    try {
      const result = await claimWalletName(walletName);
      if (!result.ok) {
        setErrorMessage(result.error.message);
        return;
      }
      onSuccess(result.data);
    } catch (error: unknown) {
      setErrorMessage(error instanceof Error ? error.message : 'Unable to save the profile.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetForTab = (tab: AuthTab) => {
    setActiveTab(tab);
    setStep('request');
    setOtpCode('');
    setMessage(null);
    setErrorMessage(null);
  };

  return (
    <div className="space-y-4">
      {step !== 'profile' && (
        <div
          className="grid grid-cols-2 p-1 rounded-xl bg-[var(--surface-200)] border border-[var(--card-border)] text-xs font-bold"
          role="tablist"
          aria-label="Account access"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'signin'}
            onClick={() => resetForTab('signin')}
            className={`py-2 rounded-lg transition-all ${
              activeTab === 'signin'
                ? 'bg-[#10B981] text-white shadow-sm'
                : 'text-[var(--surface-500)] hover:text-[var(--text-main)]'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'signup'}
            onClick={() => resetForTab('signup')}
            className={`py-2 rounded-lg transition-all ${
              activeTab === 'signup'
                ? 'bg-[#10B981] text-white shadow-sm'
                : 'text-[var(--surface-500)] hover:text-[var(--text-main)]'
            }`}
          >
            Create Account
          </button>
        </div>
      )}

      {errorMessage && (
        <div
          className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs font-semibold"
          role="alert"
        >
          {errorMessage}
        </div>
      )}
      {message && (
        <div
          className="p-3 rounded-xl bg-[var(--accent-soft)] border border-[var(--accent-border)] text-[var(--text-main)] text-xs"
          role="status"
        >
          {message}
        </div>
      )}

      {step === 'request' && (
        <form onSubmit={requestOtp} className="space-y-4">
          <label className="block text-xs font-semibold text-[var(--surface-500)]">
            Email address
            <span className="mt-1.5 flex items-center bg-[var(--input-bg)] border border-[var(--card-border)] focus-within:border-[var(--accent-border)] rounded-xl px-3.5 py-3 transition-colors">
              <Mail className="w-4 h-4 mr-2 shrink-0" aria-hidden="true" />
              <input
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
                className="w-full bg-transparent text-sm text-[var(--text-main)] focus:outline-none"
              />
            </span>
          </label>

          {activeTab === 'signup' && (
            <label className="block text-xs font-semibold text-[var(--surface-500)]">
              Wallet name (you can choose it after verifying your email)
              <span className="mt-1.5 flex items-center bg-[var(--input-bg)] border border-[var(--card-border)] focus-within:border-[var(--accent-border)] rounded-xl px-3.5 py-3 transition-colors">
                <AtSign className="w-4 h-4 mr-2 shrink-0" aria-hidden="true" />
                <input
                  type="text"
                  autoComplete="username"
                  value={walletName}
                  onChange={(event) => setWalletName(event.target.value)}
                  placeholder="your_wallet_name"
                  className="w-full bg-transparent text-sm text-[var(--text-main)] focus:outline-none"
                />
              </span>
            </label>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-3.5 btn-primary-pill disabled:opacity-60 font-heading font-extrabold text-sm flex items-center justify-center gap-2"
          >
            <span>{isSubmitting ? 'Sending code…' : 'Send email code'}</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </form>
      )}

      {step === 'verify' && (
        <form onSubmit={verifyOtp} className="space-y-4">
          <label className="block text-xs font-semibold text-[var(--surface-500)]">
            One-time code sent to {email}
            <span className="mt-1.5 flex items-center bg-[var(--input-bg)] border border-[var(--card-border)] focus-within:border-[var(--accent-border)] rounded-xl px-3.5 py-3 transition-colors">
              <Lock className="w-4 h-4 mr-2 shrink-0" aria-hidden="true" />
              <input
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]+"
                required
                minLength={6}
                maxLength={8}
                value={otpCode}
                onChange={(event) => setOtpCode(event.target.value.replace(/\D/g, ''))}
                placeholder="Enter code"
                className="w-full bg-transparent text-sm font-mono tracking-widest text-[var(--text-main)] focus:outline-none"
              />
            </span>
          </label>
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-3.5 btn-primary-pill disabled:opacity-60 font-heading font-extrabold text-sm flex items-center justify-center gap-2"
          >
            <span>{isSubmitting ? 'Verifying…' : buttonLabel}</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => {
              setStep('request');
              setOtpCode('');
              setMessage(null);
              setErrorMessage(null);
            }}
            className="w-full text-xs font-semibold text-[var(--surface-500)] hover:text-[var(--text-main)]"
          >
            Change email or resend code
          </button>
        </form>
      )}

      {step === 'profile' && (
        <form onSubmit={finishProfile} className="space-y-4">
          <label className="block text-xs font-semibold text-[var(--surface-500)]">
            Choose a unique wallet name
            <span className="mt-1.5 flex items-center bg-[var(--input-bg)] border border-[var(--card-border)] focus-within:border-[var(--accent-border)] rounded-xl px-3.5 py-3 transition-colors">
              <AtSign className="w-4 h-4 mr-2 shrink-0" aria-hidden="true" />
              <input
                type="text"
                autoComplete="username"
                required
                minLength={3}
                maxLength={20}
                pattern="[A-Za-z0-9_]{3,20}"
                value={walletName}
                onChange={(event) => setWalletName(event.target.value.replace(/^@/, ''))}
                placeholder="your_wallet_name"
                className="w-full bg-transparent text-sm text-[var(--text-main)] focus:outline-none"
              />
            </span>
          </label>
          <p className="text-[11px] text-[var(--surface-500)]">
            Use 3–20 letters, numbers, or underscores. Payment methods and KYC status are not
            collected or verified during account creation.
          </p>
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-3.5 btn-primary-pill disabled:opacity-60 font-heading font-extrabold text-sm flex items-center justify-center gap-2"
          >
            <span>{isSubmitting ? 'Saving profile…' : 'Finish account setup'}</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </form>
      )}
    </div>
  );
}
