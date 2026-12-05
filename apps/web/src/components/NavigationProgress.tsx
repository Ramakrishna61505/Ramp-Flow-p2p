'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { getDynamicLoadingDurationMs } from './PlatformLoadingAnimation';

interface NavigationProgressProps {
  isLoading?: boolean;
  message?: string;
}

export function NavigationProgress({ isLoading = false, message }: NavigationProgressProps) {
  const [progress, setProgress] = useState(0);
  const [isVisible, setIsVisible] = useState(false);
  const startedAt = useRef<number | null>(null);
  const gradId = useId();

  useEffect(() => {
    if (isLoading) {
      startedAt.current = Date.now();
      setIsVisible(true);
      setProgress(22);
      const t1 = setTimeout(() => setProgress(68), 100);
      const t2 = setTimeout(() => setProgress(88), 250);

      return () => {
        clearTimeout(t1);
        clearTimeout(t2);
      };
    }

    if (startedAt.current === null) return;

    setProgress(100);
    const targetDuration = getDynamicLoadingDurationMs();
    const remaining = Math.max(0, targetDuration - (Date.now() - startedAt.current));
    const timer = setTimeout(() => {
      startedAt.current = null;
      setIsVisible(false);
      setProgress(0);
    }, remaining);
    return () => clearTimeout(timer);
  }, [isLoading]);

  if (progress === 0 && !isVisible) return null;

  return (
    <>
      <div
        className="navigation-progress__track"
        role="progressbar"
        aria-label={message ?? 'Navigating'}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={progress}
      >
        <div className="navigation-progress__bar" style={{ width: `${progress}%` }} />
      </div>

      {isVisible && (
        <div
          className="navigation-progress__mark"
          role="status"
          aria-label={message ?? 'Loading'}
          aria-live="polite"
          aria-busy="true"
        >
          <svg className="navigation-progress__arc" viewBox="0 0 28 28" fill="none" aria-hidden="true">
            <defs>
              <linearGradient id={gradId} x1="14" y1="2" x2="26" y2="14" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#34D399" stopOpacity="1" />
                <stop offset="60%" stopColor="#10B981" stopOpacity="0.85" />
                <stop offset="100%" stopColor="#059669" stopOpacity="0" />
              </linearGradient>
            </defs>
            <circle
              cx="14"
              cy="14"
              r="11"
              stroke={`url(#${gradId})`}
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeDasharray="34 70"
            />
          </svg>
        </div>
      )}
    </>
  );
}
