'use client';

import React from 'react';

export interface RampFlowIconProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  className?: string;
}

/**
 * Ramp-Flow Official Master Icon:
 * Vibrant platform emerald (#10B981) Bitcoin ₿ & Dollar $ transfer coins with bidirectional flow arrows
 * featuring a soft static ambient neon glow.
 */
export function RampFlowIcon({
  className = 'w-7 h-7',
  alt = 'RAMP-FLOW Icon',
  style,
  ...props
}: RampFlowIconProps) {
  return (
    <img
      src="/rampflow-icon.png"
      alt={alt}
      style={{
        filter: 'drop-shadow(0 0 8px rgba(16, 185, 129, 0.38))',
        ...style,
      }}
      className={`object-contain select-none shrink-0 ${className}`}
      draggable={false}
      {...props}
    />
  );
}

export interface RampFlowLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showText?: boolean;
  className?: string;
}

/**
 * Standard Ramp-Flow Brand Logo with floating static master coin graphic & RAMP-FLOW wordmark.
 */
export function RampFlowLogo({ size = 'md', showText = true, className = '' }: RampFlowLogoProps) {
  const iconClasses = {
    sm: 'w-7.5 h-7.5',
    md: 'w-8 h-8 sm:w-9 sm:h-9',
    lg: 'w-10 h-10 sm:w-11 sm:h-11',
  }[size];

  const textClasses = {
    sm: 'text-xs sm:text-sm sm:text-base',
    md: 'text-sm sm:text-base sm:text-lg',
    lg: 'text-lg sm:text-xl',
  }[size];

  return (
    <div className={`flex items-center gap-2.5 shrink-0 select-none ${className}`}>
      {/* Floating static master coin with soft ambient glow */}
      <div className="flex items-center justify-center shrink-0">
        <RampFlowIcon className={iconClasses} />
      </div>
      {showText && (
        <div className="flex flex-col">
          <span
            className={`font-heading font-extrabold ${textClasses} tracking-tight text-[var(--text-main)] leading-none select-none`}
          >
            RAMP-<span className="text-emerald-400">FLOW</span>
          </span>
          <div className="h-0.5 w-full bg-emerald-500 mt-1 rounded-full opacity-90 shadow-xs shadow-emerald-500/40" />
        </div>
      )}
    </div>
  );
}

// Backward compatibility aliases
export const CrowIcon = RampFlowIcon;
export const CrowLogo = RampFlowLogo;
