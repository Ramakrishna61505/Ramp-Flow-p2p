'use client';

import React from 'react';
import { Sun, Moon } from 'lucide-react';
import { RampFlowLogo } from './RampFlowLogo';
import { AuthUser } from '@/lib/useAuth';

interface HeaderProps {
  isDark: boolean;
  onToggleTheme: () => void;
  onMenuClick?: () => void;
  showMenuIcon?: boolean;
  user?: AuthUser | null;
  isAuthenticated?: boolean;
  onSignInClick?: () => void;
  onSignOutClick?: () => void;
  tradeMode?: 'buy' | 'sell';
  onTradeModeChange?: (mode: 'buy' | 'sell') => void;
}

export function Header({
  isDark,
  onToggleTheme,
  onMenuClick: _onMenuClick,
  showMenuIcon: _showMenuIcon = false,
  tradeMode,
  onTradeModeChange,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-20 flex items-center justify-between px-4 py-3 sm:px-7 sm:py-4 border-b border-[var(--card-border)] bg-[var(--surface-100)]/95 backdrop-blur-md transition-colors">
      {/* Left: Brand */}
      <div className="flex items-center gap-3">
        <RampFlowLogo size="sm" />
      </div>

      {/* Right: Buy/Sell Mode Switcher & Theme Toggle */}
      <div className="flex items-center gap-2">
        {onTradeModeChange && (
          <div
            className={`flex items-center p-0.5 rounded-xl bg-[var(--surface-200)] border text-xs font-bold transition-colors ${
              tradeMode === 'buy' ? 'border-emerald-500/40' : 'border-rose-500/40'
            }`}
            role="group"
            aria-label="Trade Mode Selector"
          >
            <button
              type="button"
              onClick={() => onTradeModeChange('buy')}
              aria-pressed={tradeMode === 'buy'}
              className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
                tradeMode === 'buy'
                  ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/30 font-extrabold scale-[1.02]'
                  : 'text-[var(--surface-500)] hover:text-emerald-500 font-semibold'
              }`}
            >
              Buy
            </button>
            <button
              type="button"
              onClick={() => onTradeModeChange('sell')}
              aria-pressed={tradeMode === 'sell'}
              className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
                tradeMode === 'sell'
                  ? 'bg-rose-500 text-white shadow-md shadow-rose-500/30 font-extrabold scale-[1.02]'
                  : 'text-[var(--surface-500)] hover:text-rose-500 font-semibold'
              }`}
            >
              Sell
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={onToggleTheme}
          className="p-2 rounded-lg text-[var(--surface-600)] hover:text-[var(--text-main)] hover:bg-[var(--surface-200)] transition-colors focus:outline-none"
          aria-label="Toggle Theme"
          title="Toggle Light/Dark Theme"
        >
          {isDark ? (
            <Sun className="w-5 h-5 text-amber-400" />
          ) : (
            <Moon className="w-5 h-5 text-slate-700" />
          )}
        </button>
      </div>
    </header>
  );
}
