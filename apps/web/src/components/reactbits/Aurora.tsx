'use client';

import React from 'react';

interface AuroraProps {
  colorStops?: string[];
  amplitude?: number;
  blend?: number;
  className?: string;
  children?: React.ReactNode;
}

export function Aurora({
  colorStops = ['#059669', '#0d9488', '#10b981'],
  className = '',
  children,
}: AuroraProps) {
  return (
    <div className={`relative overflow-hidden ${className}`}>
      {/* Dynamic Aurora Glow Orbs */}
      <div
        className="pointer-events-none absolute -top-40 -left-40 h-96 w-96 rounded-full blur-[120px] opacity-25 animate-pulse"
        style={{ backgroundColor: colorStops[0] }}
      />
      <div
        className="pointer-events-none absolute top-20 -right-20 h-[380px] w-[380px] rounded-full blur-[140px] opacity-20"
        style={{ backgroundColor: colorStops[1] }}
      />
      <div
        className="pointer-events-none absolute -bottom-40 left-1/3 h-80 w-80 rounded-full blur-[130px] opacity-15"
        style={{ backgroundColor: colorStops[2] }}
      />
      <div className="relative z-10">{children}</div>
    </div>
  );
}
