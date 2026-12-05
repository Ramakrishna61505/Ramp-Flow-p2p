'use client';

import { RampFlowIcon } from './RampFlowLogo';

interface NetworkInformationLike {
  effectiveType?: 'slow-2g' | '2g' | '3g' | '4g' | string;
  downlink?: number;
  rtt?: number;
  saveData?: boolean;
}

export const BASE_LOADING_DURATION_MS = 500;

/**
 * Computes a minimum loading indicator duration (in ms) centered at 0.5s (500ms)
 * and scaled dynamically from the browser's Network Information API when available.
 */
export function getDynamicLoadingDurationMs(): number {
  if (typeof navigator === 'undefined') return BASE_LOADING_DURATION_MS;

  const nav = navigator as Navigator & { connection?: NetworkInformationLike };
  const conn = nav.connection;
  if (!conn) return BASE_LOADING_DURATION_MS;

  if (conn.saveData) return 300;

  switch (conn.effectiveType) {
    case 'slow-2g':
    case '2g':
      return 950;
    case '3g':
      return 700;
    case '4g':
      if (typeof conn.downlink === 'number' && conn.downlink >= 10) return 350;
      return BASE_LOADING_DURATION_MS;
    default:
      if (typeof conn.rtt === 'number' && conn.rtt > 300) return 850;
      return BASE_LOADING_DURATION_MS;
  }
}

export function PlatformLoadingMark() {
  return (
    <div className="platform-loading__mark" aria-hidden="true">
      <div className="platform-loading__brand">
        <RampFlowIcon className="platform-loading__icon" alt="" />
      </div>

      <div className="platform-loading__rail-row">
        <span className="platform-loading__node platform-loading__node--inr">
          <span className="platform-loading__dot" />
          INR
        </span>

        <div className="platform-loading__rail">
          <span className="platform-loading__beam" />
        </div>

        <span className="platform-loading__node platform-loading__node--usdt">
          USDT
          <span className="platform-loading__dot platform-loading__dot--ember" />
        </span>
      </div>
    </div>
  );
}

export function PlatformLoadingAnimation() {
  return (
    <div
      className="platform-loading"
      role="status"
      aria-label="Loading"
      aria-live="polite"
      aria-busy="true"
    >
      <PlatformLoadingMark />
    </div>
  );
}
