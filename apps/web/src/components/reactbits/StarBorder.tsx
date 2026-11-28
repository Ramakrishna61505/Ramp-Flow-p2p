'use client';

import React from 'react';

interface StarBorderProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  as?: React.ElementType;
  className?: string;
  color?: string;
  speed?: string;
  children?: React.ReactNode;
  [key: string]: unknown;
}

export function StarBorder({
  as: Component = 'button',
  className = '',
  color = '#10b981',
  speed = '4s',
  children,
  ...props
}: StarBorderProps) {
  return (
    <Component
      className={`relative inline-flex items-center justify-center overflow-hidden rounded-xl p-[1px] font-heading font-extrabold transition-transform active:scale-95 cursor-pointer ${className}`}
      {...props}
    >
      <span
        className="absolute inset-[-1000%] animate-[spin_4s_linear_infinite]"
        style={{
          background: `conic-gradient(from 90deg at 50% 50%, transparent 0%, transparent 65%, ${color} 85%, #34d399 100%)`,
          animationDuration: speed,
        }}
      />
      <span className="relative z-10 flex h-full w-full items-center justify-center rounded-xl bg-slate-900/90 px-4 py-2 text-inherit backdrop-blur-xl">
        {children}
      </span>
    </Component>
  );
}
