'use client';

import React from 'react';

export function SkeletonCard() {
  return (
    <div
      data-testid="skeleton-card"
      className="w-full xs:max-w-md bg-[var(--surface-100)] xs:rounded-3xl border border-[var(--card-border)] shadow-2xl relative z-10 flex flex-col overflow-hidden min-h-[600px] p-5 sm:p-7 space-y-5 animate-pulse"
    >
      {/* Skeleton Header */}
      <div className="flex items-center justify-between pb-4 border-b border-[var(--card-border)]/60">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[var(--surface-300)]" />
          <div className="w-24 h-5 rounded-md bg-[var(--surface-300)]" />
        </div>
        <div className="w-8 h-8 rounded-lg bg-[var(--surface-300)]" />
      </div>

      {/* Hero Banner Skeleton */}
      <div className="p-5 rounded-2xl bg-[var(--surface-200)] space-y-3">
        <div className="flex justify-between items-center">
          <div className="w-28 h-3.5 rounded bg-[var(--surface-300)]" />
          <div className="w-16 h-4 rounded-full bg-[var(--surface-300)]" />
        </div>
        <div className="w-48 h-8 rounded bg-[var(--surface-300)]" />
        <div className="w-32 h-3 rounded bg-[var(--surface-300)]" />
        <div className="grid grid-cols-2 gap-3 pt-2">
          <div className="h-10 rounded-xl bg-[var(--surface-300)]" />
          <div className="h-10 rounded-xl bg-[var(--surface-300)]" />
        </div>
      </div>

      {/* Tabs Skeleton */}
      <div className="grid grid-cols-2 gap-2">
        <div className="h-10 rounded-xl bg-[var(--surface-200)]" />
        <div className="h-10 rounded-xl bg-[var(--surface-200)]" />
      </div>

      {/* Input Box Skeleton 1 */}
      <div className="p-4 rounded-2xl bg-[var(--surface-200)] space-y-2">
        <div className="flex justify-between">
          <div className="w-20 h-3 rounded bg-[var(--surface-300)]" />
          <div className="w-24 h-3 rounded bg-[var(--surface-300)]" />
        </div>
        <div className="flex justify-between items-center">
          <div className="w-32 h-7 rounded bg-[var(--surface-300)]" />
          <div className="w-20 h-8 rounded-xl bg-[var(--surface-300)]" />
        </div>
      </div>

      {/* Input Box Skeleton 2 */}
      <div className="p-4 rounded-2xl bg-[var(--surface-200)] space-y-2">
        <div className="flex justify-between">
          <div className="w-20 h-3 rounded bg-[var(--surface-300)]" />
          <div className="w-24 h-3 rounded bg-[var(--surface-300)]" />
        </div>
        <div className="flex justify-between items-center">
          <div className="w-32 h-7 rounded bg-[var(--surface-300)]" />
          <div className="w-20 h-8 rounded-xl bg-[var(--surface-300)]" />
        </div>
      </div>

      {/* Action Button Skeleton */}
      <div className="pt-2">
        <div className="w-full h-13 rounded-xl bg-gradient-to-r from-emerald-500/20 via-emerald-500/30 to-emerald-500/20" />
      </div>
    </div>
  );
}
