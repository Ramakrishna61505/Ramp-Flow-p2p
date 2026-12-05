import { useId } from 'react';

interface AdminNavigationLoaderProps {
  variant?: 'fullscreen' | 'topbar';
  label?: string;
}

export function AdminNavigationLoader({
  variant = 'topbar',
  label = 'Loading',
}: AdminNavigationLoaderProps) {
  const gradId = useId();

  if (variant === 'fullscreen') {
    return (
      <div
        className="admin-rail-loader"
        role="status"
        aria-label={label}
        aria-live="polite"
        aria-busy="true"
      >
        <div className="admin-rail-loader__mark" aria-hidden="true">
          <div className="admin-rail-loader__brand">
            <img src="/rampflow-icon.png" alt="" />
          </div>

          <div className="admin-rail-loader__rail-row">
            <span className="admin-rail-loader__node">
              <span className="admin-rail-loader__dot" />
              INR
            </span>

            <div className="admin-rail-loader__rail">
              <span className="admin-rail-loader__beam" />
            </div>

            <span className="admin-rail-loader__node admin-rail-loader__node--usdt">
              USDT
              <span className="admin-rail-loader__dot admin-rail-loader__dot--ember" />
            </span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      <div
        className="admin-topbar-progress"
        role="status"
        aria-label="Loading section"
        aria-live="polite"
        aria-busy="true"
      >
        <div className="admin-topbar-progress__beam" />
      </div>

      <div className="admin-topbar-mark" aria-hidden="true">
        <svg className="admin-topbar-mark__arc" viewBox="0 0 28 28" fill="none">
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
    </>
  );
}
