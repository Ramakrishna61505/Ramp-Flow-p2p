'use client';

import React from 'react';

interface BlurTextProps {
  text: string;
  className?: string;
  highlightText?: string;
  highlightClassName?: string;
}

export function BlurText({
  text,
  className = '',
  highlightText,
  highlightClassName = 'text-transparent bg-clip-text bg-gradient-to-r from-emerald-500 to-teal-400',
}: BlurTextProps) {
  if (!highlightText) {
    return <span className={className}>{text}</span>;
  }

  const parts = text.split(highlightText);

  return (
    <span className={className}>
      {parts[0]}
      <span className={highlightClassName}>{highlightText}</span>
      {parts[1] || ''}
    </span>
  );
}
