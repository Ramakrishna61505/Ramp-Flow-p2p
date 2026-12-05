'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { PlatformLoadingMark, getDynamicLoadingDurationMs } from './PlatformLoadingAnimation';

export function NavigationTransitionLoader() {
  const pathname = usePathname();
  const previousPathname = useRef(pathname);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    if (previousPathname.current === pathname) return;
    previousPathname.current = pathname;
    setIsVisible(true);

    const durationMs = getDynamicLoadingDurationMs();
    const timer = window.setTimeout(() => setIsVisible(false), durationMs);
    return () => window.clearTimeout(timer);
  }, [pathname]);

  if (!isVisible) return null;

  return (
    <div
      className="navigation-transition-loader"
      role="status"
      aria-label="Loading"
      aria-live="polite"
      aria-busy="true"
    >
      <PlatformLoadingMark />
    </div>
  );
}
