'use client';

import React, { useState, useEffect } from 'react';
import { Zap } from 'lucide-react';

interface NavigationProgressProps {
  isLoading?: boolean;
  message?: string;
}

export function NavigationProgress({ isLoading = false, message }: NavigationProgressProps) {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (!isLoading) {
      setProgress(100);
      const timer = setTimeout(() => setProgress(0), 400);
      return () => clearTimeout(timer);
    }

    setProgress(20);
    const t1 = setTimeout(() => setProgress(65), 150);
    const t2 = setTimeout(() => setProgress(85), 400);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [isLoading]);

  if (progress === 0 && !isLoading) return null;

  return (
    <>
      {/* Top glowing progress bar */}
      <div className="fixed top-0 inset-x-0 z-50 h-1 bg-transparent overflow-hidden pointer-events-none">
        <div
          className="h-full bg-gradient-to-r from-teal-400 via-emerald-500 to-teal-300 shadow-lg shadow-emerald-500/50 transition-all duration-300 ease-out"
          style={{ width: `${progress}%` }}
        />
      </div>

      {/* Optional full-screen redirect overlay if message provided */}
      {isLoading && message && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs animate-in fade-in duration-200 pointer-events-auto">
          <div className="p-6 rounded-3xl bg-[var(--surface-100)] border border-[var(--card-border)] shadow-2xl flex flex-col items-center gap-4 text-center max-w-xs animate-in zoom-in-95 duration-200">
            <div className="relative w-14 h-14 flex items-center justify-center">
              <div className="absolute inset-0 rounded-2xl bg-emerald-500/20 animate-ping" />
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-400 flex items-center justify-center text-white shadow-lg shadow-emerald-500/30">
                <Zap className="w-6 h-6 fill-white text-white animate-bounce" />
              </div>
            </div>
            <div className="space-y-1">
              <h4 className="font-heading font-extrabold text-sm text-[var(--text-main)]">
                {message}
              </h4>
              <p className="text-[11px] text-[var(--surface-500)]">
                Securing custodial routing parameters...
              </p>
            </div>
            <div className="w-32 bg-[var(--surface-200)] h-1.5 rounded-full overflow-hidden">
              <div className="bg-emerald-500 h-full w-2/3 animate-pulse rounded-full" />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
