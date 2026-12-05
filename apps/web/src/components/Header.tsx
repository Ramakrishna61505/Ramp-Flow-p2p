'use client';

import React from 'react';
import { Sun, Moon } from 'lucide-react';
import { RampFlowLogo } from './RampFlowLogo';
import { AuthUser } from '@/lib/useAuth';
import { useTheme } from '@/lib/ThemeProvider';

interface HeaderProps {
  isDark?: boolean;
  onToggleTheme?: (e?: React.MouseEvent) => void;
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
  isDark: propIsDark,
  onToggleTheme: propOnToggleTheme,
  onMenuClick: _onMenuClick,
  showMenuIcon: _showMenuIcon = false,
  tradeMode,
  onTradeModeChange,
}: HeaderProps) {
  const { isDark: contextIsDark, toggleTheme: contextToggleTheme } = useTheme();
  const isDark = propIsDark !== undefined ? propIsDark : contextIsDark;

  const handleToggle = (e: React.MouseEvent) => {
    if (propOnToggleTheme) {
      propOnToggleTheme(e);
    } else {
      contextToggleTheme(e);
    }
  };
  return (
    <header className="flex items-center justify-between px-4 py-3 sm:px-6 sm:py-3.5 border-b border-[var(--card-border)] bg-[var(--surface-100)] backdrop-blur-md transition-colors">
      {/* Left: Brand */}
      <div className="flex items-center gap-3">
        <RampFlowLogo size="sm" />
      </div>

      {/* Right: Buy/Sell Mode Switcher & Theme Toggle */}
      <div className="flex items-center gap-2">
        {onTradeModeChange && (
          <div
            className="flex items-center p-[3px] rounded-full bg-[var(--input-bg)] border border-[var(--input-border)] text-xs font-medium"
            role="group"
            aria-label="Trade Mode Selector"
          >
            <button
              type="button"
              onClick={() => onTradeModeChange('buy')}
              aria-pressed={tradeMode === 'buy'}
              className={`px-3 py-1 rounded-full transition-colors cursor-pointer ${
                tradeMode === 'buy'
                  ? 'bg-[#10B981] text-white font-semibold'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
              }`}
            >
              Buy
            </button>
            <button
              type="button"
              onClick={() => onTradeModeChange('sell')}
              aria-pressed={tradeMode === 'sell'}
              className={`px-3 py-1 rounded-full transition-colors cursor-pointer ${
                tradeMode === 'sell'
                  ? 'bg-rose-500 text-white font-semibold'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
              }`}
            >
              Sell
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={handleToggle}
          className="w-8 h-8 rounded-full border border-[var(--input-border)] bg-[var(--surface-200)] text-[var(--text-muted)] hover:text-[var(--brand-text)] hover:border-[var(--card-border-hover)] flex items-center justify-center transition-colors cursor-pointer"
          aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          aria-pressed={isDark}
          title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
        >
          {isDark ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5" />}
        </button>
      </div>
    </header>
  );
}
