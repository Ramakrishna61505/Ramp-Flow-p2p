import React from 'react';

export interface CrowIconProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  style?: React.CSSProperties;
}

/**
 * Ramp-Flow Official Master Icon (Admin):
 * Vibrant platform emerald (#10B981) Bitcoin ₿ & Dollar $ transfer coins with bidirectional flow arrows
 * featuring a soft static ambient neon glow.
 */
export function CrowIcon({
  style,
  className,
  alt = 'RAMP-FLOW Admin Icon',
  ...props
}: CrowIconProps) {
  return (
    <img
      src="/rampflow-icon.png"
      alt={alt}
      style={{
        display: 'inline-block',
        verticalAlign: 'middle',
        objectFit: 'contain',
        filter: 'drop-shadow(0 0 8px rgba(16, 185, 129, 0.38))',
        ...style,
      }}
      className={`select-none shrink-0 ${className || ''}`}
      draggable={false}
      {...props}
    />
  );
}

export const RampFlowIcon = CrowIcon;
