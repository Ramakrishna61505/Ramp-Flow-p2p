'use client';

import { useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { RampFlowLogo, RampFlowIcon } from '@/components/RampFlowLogo';
import { AuthForm } from '@/components/AuthForm';
import { useAuth } from '@/lib/useAuth';
import { buildAuthRedirectTarget } from '@/lib/authRedirect';

function AuthContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, isAuthenticated, isLoading } = useAuth();

  const redirectTarget = buildAuthRedirectTarget(searchParams.get('redirect'), {
    amount: searchParams.get('amount'),
    asset: searchParams.get('asset'),
    mode: searchParams.get('mode'),
  });
  const initialAmount = searchParams.get('amount');
  const initialMode = searchParams.get('mode') === 'sell' ? 'sell' : 'buy';
  const initialAsset = searchParams.get('asset') === 'USDC' ? 'USDC' : 'USDT';

  useEffect(() => {
    if (!isLoading && isAuthenticated && user?.walletNameInitialized) {
      router.replace(redirectTarget);
    }
  }, [isAuthenticated, isLoading, redirectTarget, router, user?.walletNameInitialized]);

  const handleSuccess = () => {
    router.push(redirectTarget);
  };

  return (
    <div className="min-h-screen w-full bg-[var(--bg-page)] text-[var(--text-main)] flex flex-col justify-between relative">
      <div className="fixed inset-0 pointer-events-none ambient-glow z-0" />
      <div className="fixed inset-0 pointer-events-none ambient-grid z-0 opacity-40" />

      <header className="relative z-10 w-full border-b border-[var(--card-border)] bg-[var(--surface-100)]/80 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5 hover:opacity-90 transition-opacity">
            <RampFlowLogo size="sm" />
          </Link>
          <Link
            href="/"
            className="flex items-center gap-1.5 text-xs font-semibold text-[var(--surface-500)] hover:text-[var(--text-main)] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Back to Landing Page</span>
          </Link>
        </div>
      </header>

      <main className="relative z-10 flex-1 flex items-center justify-center p-4 py-10">
        <div className="w-full max-w-md glass-card rounded-3xl shadow-2xl overflow-hidden p-6 sm:p-8 space-y-5 animate-in fade-in zoom-in-95 duration-200">
          <div className="text-center space-y-1.5">
            <div className="mx-auto flex items-center justify-center mb-3">
              <RampFlowIcon className="w-14 h-14" />
            </div>
            <h1 className="font-heading font-extrabold text-2xl text-[var(--text-main)] tracking-tight">
              Sign in to RAMP-FLOW
            </h1>
            <p className="text-xs text-[var(--surface-500)]">
              Email-verified account access for the INR P2P test platform
            </p>
          </div>

          {initialAmount && (
            <div className="p-3.5 rounded-2xl bg-[var(--accent-soft)] border border-[var(--accent-border)] flex items-center justify-between text-xs">
              <div className="space-y-0.5">
                <span className="text-[10px] uppercase font-extrabold text-[var(--brand-text)] tracking-wider">
                  Pending Trade Intent
                </span>
                <div className="font-heading font-extrabold text-sm text-[var(--text-main)] tabular-nums">
                  ₹{Number(initialAmount).toLocaleString()} ·{' '}
                  {initialMode === 'buy' ? 'Buy' : 'Sell'} {initialAsset}
                </div>
              </div>
              <span className="text-[11px] font-bold text-[var(--brand-text)] bg-[var(--accent-soft)] border border-[var(--accent-border)] px-2 py-0.5 rounded-md">
                Not reserved
              </span>
            </div>
          )}

          <AuthForm buttonLabel="Verify and continue" onSuccess={handleSuccess} />
        </div>
      </main>

      <footer className="relative z-10 border-t border-[var(--card-border)] bg-[var(--surface-100)] py-4 text-center text-xs text-[var(--surface-500)]">
        © 2026 RAMP-FLOW. All rights reserved.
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
