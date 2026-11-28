'use client';

import React from 'react';

interface ShinyTextProps {
  text: string;
  disabled?: boolean;
  speed?: number;
  className?: string;
  gradient?: string;
}

export function ShinyText({
  text,
  disabled = false,
  speed = 3,
  className = '',
  gradient = 'from-emerald-400 via-teal-200 to-emerald-400',
}: ShinyTextProps) {
  if (disabled) {
    return <span className={className}>{text}</span>;
  }

  return (
    <span
      className={`inline-block font-semibold bg-clip-text text-transparent bg-gradient-to-r ${gradient} bg-[length:200%_auto] animate-shine ${className}`}
      style={{ animationDuration: `${speed}s` }}
    >
      {text}
    </span>
  );
}
