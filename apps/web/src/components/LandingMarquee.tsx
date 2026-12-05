'use client';

import React, { useEffect, useRef, useState } from 'react';

interface LandingMarqueeProps {
  children: React.ReactNode;
  /** Scroll speed in pixels per second */
  speed?: number;
  direction?: 'left' | 'right';
  className?: string;
}

/**
 * Smooth requestAnimationFrame infinite horizontal marquee loop.
 * Decelerates smoothly to a stop when the pointer hovers anywhere over the area
 * and resumes seamlessly when the pointer leaves.
 */
export function LandingMarquee({
  children,
  speed = 55,
  direction = 'left',
  className = '',
}: LandingMarqueeProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const firstCopyRef = useRef<HTMLDivElement>(null);
  const offsetRef = useRef<number>(0);
  const currentSpeedRef = useRef<number>(speed);

  const [isHovered, setIsHovered] = useState(false);
  const [isTabHidden, setIsTabHidden] = useState(false);

  const isPaused = isHovered || isTabHidden;
  const isPausedRef = useRef<boolean>(isPaused);

  useEffect(() => {
    isPausedRef.current = isPaused;
  }, [isPaused]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const onVisibilityChange = () => {
      setIsTabHidden(document.visibilityState === 'hidden');
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, []);

  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const targetSpeed = isPausedRef.current ? 0 : speed;
      currentSpeedRef.current += (targetSpeed - currentSpeedRef.current) * 0.14;

      const track = trackRef.current;
      const firstCopy = firstCopyRef.current;

      if (track && firstCopy) {
        const loopWidth = firstCopy.offsetWidth;
        if (loopWidth > 0 && currentSpeedRef.current > 0.05) {
          if (direction === 'left') {
            offsetRef.current -= currentSpeedRef.current * dt;
            if (offsetRef.current <= -loopWidth) {
              offsetRef.current += loopWidth;
            }
          } else {
            offsetRef.current += currentSpeedRef.current * dt;
            if (offsetRef.current >= 0) {
              offsetRef.current -= loopWidth;
            }
          }
          track.style.transform = `translate3d(${offsetRef.current.toFixed(2)}px, 0, 0)`;
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [direction, speed]);

  return (
    <div
      className={`marquee-viewport py-3 ${className}`}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onFocusCapture={() => setIsHovered(true)}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setIsHovered(false);
        }
      }}
    >
      <div ref={trackRef} className="flex w-max will-change-transform">
        <div ref={firstCopyRef} className="flex items-stretch gap-4 pr-4 shrink-0">
          {children}
        </div>
        <div aria-hidden="true" className="flex items-stretch gap-4 pr-4 shrink-0">
          {children}
        </div>
      </div>
    </div>
  );
}

interface InteractiveGlassCardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  emberVariant?: boolean;
}

/**
 * Smoked-glass card with cursor-tracking ember spotlight, 3D hover lift,
 * rim illumination, and bottom accent sweep.
 */
export function InteractiveGlassCard({
  children,
  emberVariant = false,
  className = '',
  onMouseMove,
  onMouseLeave,
  ...rest
}: InteractiveGlassCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = cardRef.current;
    if (el) {
      const rect = el.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      el.style.setProperty('--mouse-x', `${x}px`);
      el.style.setProperty('--mouse-y', `${y}px`);
    }
    onMouseMove?.(e);
  };

  const handleMouseLeave = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = cardRef.current;
    if (el) {
      el.style.removeProperty('--mouse-x');
      el.style.removeProperty('--mouse-y');
    }
    onMouseLeave?.(e);
  };

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className={`${emberVariant ? 'glass-card-ember' : 'glass-card'} loop-card ${className}`}
      {...rest}
    >
      {children}
      <span className="loop-card-bar" aria-hidden="true" />
    </div>
  );
}
