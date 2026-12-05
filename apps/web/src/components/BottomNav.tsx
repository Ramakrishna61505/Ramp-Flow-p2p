'use client';

import React from 'react';
import { ArrowLeftRight, Store, Clock, User, Wallet } from 'lucide-react';

export type NavTab =
  'trade' | 'market' | 'wallet' | 'orders' | 'profile' | 'buy' | 'sell' | 'trade-room';

interface BottomNavProps {
  activeTab: NavTab;
  onTabChange: (tab: NavTab) => void;
}

export function BottomNav({ activeTab, onTabChange }: BottomNavProps) {
  // Hide bottom nav during active live trade room to give full focus to payment & trade details
  if (activeTab === 'trade-room') return null;

  const normalizedActive = activeTab === 'buy' || activeTab === 'sell' ? 'trade' : activeTab;

  const tabs = [
    { id: 'trade' as const, label: 'Trade', icon: ArrowLeftRight },
    { id: 'market' as const, label: 'Market', icon: Store },
    { id: 'wallet' as const, label: 'Wallet', icon: Wallet },
    { id: 'orders' as const, label: 'Orders', icon: Clock },
    { id: 'profile' as const, label: 'Profile', icon: User },
  ];

  return (
    <nav
      data-testid="bottomNav-container"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-[var(--bg-sidebar)] backdrop-blur-xl border-t border-[var(--sidebar-border)] px-2 pt-2 pb-[max(12px,env(safe-area-inset-bottom))] transition-colors"
      aria-label="Mobile Navigation"
    >
      <div className="flex items-center justify-around max-w-md mx-auto">
        {tabs.map((tab) => {
          const isActive = normalizedActive === tab.id;
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onTabChange(tab.id)}
              className={`flex flex-col items-center gap-1 py-1 px-3 rounded-full transition-colors cursor-pointer ${
                isActive
                  ? 'text-[var(--brand-text)] font-semibold'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-main)] font-normal'
              }`}
            >
              <div className="relative">
                <Icon className="w-5 h-5" />
                {tab.id === 'orders' && (
                  <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-[#10B981]" />
                )}
              </div>
              <span className="text-[11px] tracking-[0.02em]">{tab.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
