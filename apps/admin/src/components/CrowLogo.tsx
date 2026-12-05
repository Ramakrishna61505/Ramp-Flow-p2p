import React from 'react';

export interface CrowIconProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  style?: React.CSSProperties;
}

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
        ...style,
      }}
      className={`select-none shrink-0 ${className || ''}`}
      draggable={false}
      {...props}
    />
  );
}

export const RampFlowIcon = CrowIcon;
