import { useState } from 'react';

interface DataPoint {
  date: string;
  txCount: number;
  volumeInr: number; // in Lakhs
  feesInr: number; // in INR
}

const ANALYTICS_DATA_30D: DataPoint[] = [
  { date: 'Nov 12', txCount: 38, volumeInr: 28.5, feesInr: 7125 },
  { date: 'Nov 13', txCount: 42, volumeInr: 32.0, feesInr: 8000 },
  { date: 'Nov 14', txCount: 47, volumeInr: 36.8, feesInr: 9200 },
  { date: 'Nov 15', txCount: 52, volumeInr: 41.2, feesInr: 10300 },
  { date: 'Nov 16', txCount: 45, volumeInr: 35.0, feesInr: 8750 },
  { date: 'Nov 17', txCount: 58, volumeInr: 46.4, feesInr: 11600 },
  { date: 'Nov 18', txCount: 64, volumeInr: 51.2, feesInr: 12800 },
  { date: 'Nov 19', txCount: 71, volumeInr: 58.6, feesInr: 14650 },
  { date: 'Nov 20', txCount: 68, volumeInr: 54.0, feesInr: 13500 },
  { date: 'Nov 21', txCount: 79, volumeInr: 64.8, feesInr: 16200 },
  { date: 'Nov 22', txCount: 86, volumeInr: 72.4, feesInr: 18100 },
  { date: 'Nov 23', txCount: 92, volumeInr: 81.0, feesInr: 20250 },
  { date: 'Nov 24', txCount: 104, volumeInr: 94.5, feesInr: 23625 },
  { date: 'Nov 25', txCount: 118, volumeInr: 108.2, feesInr: 27050 },
];

export function AnalyticsCharts() {
  const [range, setRange] = useState<'7D' | '14D' | '30D'>('14D');
  const [activeMetric, setActiveMetric] = useState<'volume' | 'fees'>('volume');
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const displayData =
    range === '7D'
      ? ANALYTICS_DATA_30D.slice(-7)
      : range === '14D'
        ? ANALYTICS_DATA_30D
        : ANALYTICS_DATA_30D;

  const totalVolumeCr = (displayData.reduce((acc, d) => acc + d.volumeInr, 0) / 100).toFixed(2);
  const totalFeesInr = displayData.reduce((acc, d) => acc + d.feesInr, 0);
  const totalTxCount = displayData.reduce((acc, d) => acc + d.txCount, 0);

  // SVG Chart Geometry
  const width = 760;
  const height = 190;
  const paddingX = 36;
  const paddingY = 20;

  const maxVal =
    activeMetric === 'volume'
      ? Math.max(...displayData.map((d) => d.volumeInr)) * 1.15
      : Math.max(...displayData.map((d) => d.feesInr)) * 1.15;

  const minVal = 0;

  const points = displayData.map((d, i) => {
    const val = activeMetric === 'volume' ? d.volumeInr : d.feesInr;
    const x = paddingX + (i / (displayData.length - 1)) * (width - paddingX * 2);
    const y =
      height - paddingY - ((val - minVal) / (maxVal - minVal || 1)) * (height - paddingY * 2);
    return { x, y, data: d };
  });

  const pathD = points.reduce((acc, p, i) => {
    if (i === 0) return `M ${p.x} ${p.y}`;
    const prev = points[i - 1];
    if (!prev) return acc;
    const cx1 = prev.x + (p.x - prev.x) / 2;
    const cy1 = prev.y;
    const cx2 = prev.x + (p.x - prev.x) / 2;
    const cy2 = p.y;
    return `${acc} C ${cx1} ${cy1}, ${cx2} ${cy2}, ${p.x} ${p.y}`;
  }, '');

  const firstPoint = points[0];
  const lastPoint = points[points.length - 1];
  const areaD =
    firstPoint && lastPoint
      ? `${pathD} L ${lastPoint.x} ${height - paddingY} L ${firstPoint.x} ${height - paddingY} Z`
      : '';

  const hoveredPoint = hoveredIndex !== null ? points[hoveredIndex] : null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Minimalist Fintech Metric Cards */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
          gap: 12,
        }}
      >
        <div
          className="admin-stat-card admin-stat-card--light"
          style={{
            padding: '14px 16px',
            borderRadius: 12,
            backgroundColor: 'rgba(30, 31, 30, 0.7)',
            border: '1px solid rgba(255, 255, 255, 0.07)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span
              style={{
                fontSize: 11,
                color: '#B0B0B0',
                fontWeight: 600,
                textTransform: 'uppercase',
                letterSpacing: '0.04em',
              }}
            >
              Period Volume
            </span>
            <span
              style={{
                fontSize: 10,
                color: '#B9FF66',
                fontWeight: 700,
                backgroundColor: 'rgba(185, 255, 102, 0.1)',
                padding: '2px 6px',
                borderRadius: 4,
              }}
            >
              +24.8%
            </span>
          </div>
          <div
            className="cl-tabular"
            style={{ fontSize: 22, fontWeight: 800, marginTop: 4, color: '#FFFFFF' }}
          >
            ₹{totalVolumeCr} Cr
          </div>
          <div style={{ fontSize: 11, color: '#B0B0B0', marginTop: 2 }}>
            Instant UPI & IMPS Rails
          </div>
        </div>

        <div
          className="admin-stat-card"
          style={{
            padding: '14px 16px',
            borderRadius: 12,
            backgroundColor: 'rgba(30, 31, 30, 0.7)',
            border: '1px solid rgba(255, 255, 255, 0.07)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span
              style={{
                fontSize: 11,
                color: '#B0B0B0',
                fontWeight: 600,
                textTransform: 'uppercase',
                letterSpacing: '0.04em',
              }}
            >
              Fees Collected
            </span>
            <span
              style={{
                fontSize: 10,
                color: '#B9FF66',
                fontWeight: 700,
                backgroundColor: 'rgba(185, 255, 102, 0.1)',
                padding: '2px 6px',
                borderRadius: 4,
              }}
            >
              0.25% Rail
            </span>
          </div>
          <div
            className="cl-tabular"
            style={{ fontSize: 22, fontWeight: 800, marginTop: 4, color: '#FFFFFF' }}
          >
            ₹{totalFeesInr.toLocaleString('en-IN')}
          </div>
          <div style={{ fontSize: 11, color: '#B0B0B0', marginTop: 2 }}>Platform Revenue (INR)</div>
        </div>

        <div
          className="admin-stat-card admin-stat-card--light"
          style={{
            padding: '14px 16px',
            borderRadius: 12,
            backgroundColor: 'rgba(30, 31, 30, 0.7)',
            border: '1px solid rgba(255, 255, 255, 0.07)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span
              style={{
                fontSize: 11,
                color: '#B0B0B0',
                fontWeight: 600,
                textTransform: 'uppercase',
                letterSpacing: '0.04em',
              }}
            >
              Completed Orders
            </span>
            <span
              style={{
                fontSize: 10,
                color: '#B9FF66',
                fontWeight: 700,
                backgroundColor: 'rgba(185, 255, 102, 0.1)',
                padding: '2px 6px',
                borderRadius: 4,
              }}
            >
              99.2% Rate
            </span>
          </div>
          <div
            className="cl-tabular"
            style={{ fontSize: 22, fontWeight: 800, marginTop: 4, color: '#FFFFFF' }}
          >
            {totalTxCount.toLocaleString()}
          </div>
          <div style={{ fontSize: 11, color: '#B0B0B0', marginTop: 2 }}>
            Custodial trades completed
          </div>
        </div>

        <div
          className="admin-stat-card"
          style={{
            padding: '14px 16px',
            borderRadius: 12,
            backgroundColor: 'rgba(30, 31, 30, 0.7)',
            border: '1px solid rgba(255, 255, 255, 0.07)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span
              style={{
                fontSize: 11,
                color: '#B0B0B0',
                fontWeight: 600,
                textTransform: 'uppercase',
                letterSpacing: '0.04em',
              }}
            >
              Avg Release Speed
            </span>
            <span
              style={{
                fontSize: 10,
                color: '#B9FF66',
                fontWeight: 700,
                backgroundColor: 'rgba(185, 255, 102, 0.1)',
                padding: '2px 6px',
                borderRadius: 4,
              }}
            >
              38.4s
            </span>
          </div>
          <div
            className="cl-tabular"
            style={{ fontSize: 22, fontWeight: 800, marginTop: 4, color: '#FFFFFF' }}
          >
            38.4s
          </div>
          <div style={{ fontSize: 11, color: '#B0B0B0', marginTop: 2 }}>
            Median settlement from payment
          </div>
        </div>
      </div>

      {/* Minimalist Interactive Area Chart */}
      <div
        className="admin-chart-card"
        style={{
          padding: 18,
          borderRadius: 14,
          backgroundColor: 'rgba(30, 31, 30, 0.7)',
          border: '1px solid rgba(255, 255, 255, 0.07)',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 10,
            marginBottom: 12,
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <h4 style={{ margin: 0, fontSize: 14, fontWeight: 700, color: '#FFFFFF' }}>
                {activeMetric === 'volume' ? 'Settlement Volume Trend' : 'Fee Revenue Trend'}
              </h4>
              <span
                style={{
                  fontSize: 10,
                  fontWeight: 700,
                  backgroundColor: 'rgba(185, 255, 102, 0.1)',
                  color: '#B9FF66',
                  padding: '2px 6px',
                  borderRadius: 4,
                }}
              >
                LIVE
              </span>
            </div>
            <p style={{ margin: '2px 0 0', fontSize: 11, color: '#B0B0B0' }}>
              {activeMetric === 'volume'
                ? 'Daily INR volume executed via direct peer-to-peer settlement'
                : 'Protocol fee collection credited to treasury'}
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {/* Metric Switcher */}
            <div
              style={{
                display: 'inline-flex',
                borderRadius: 6,
                backgroundColor: 'rgba(255, 255, 255, 0.04)',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                padding: 2,
              }}
            >
              <button
                type="button"
                onClick={() => setActiveMetric('volume')}
                style={{
                  padding: '3px 8px',
                  borderRadius: 4,
                  border: 'none',
                  backgroundColor: activeMetric === 'volume' ? '#B9FF66' : 'transparent',
                  color: activeMetric === 'volume' ? '#ffffff' : '#B0B0B0',
                  fontSize: 11,
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Volume
              </button>
              <button
                type="button"
                onClick={() => setActiveMetric('fees')}
                style={{
                  padding: '3px 8px',
                  borderRadius: 4,
                  border: 'none',
                  backgroundColor: activeMetric === 'fees' ? '#B9FF66' : 'transparent',
                  color: activeMetric === 'fees' ? '#ffffff' : '#B0B0B0',
                  fontSize: 11,
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Fees
              </button>
            </div>

            {/* Timeframe Switcher */}
            <div
              style={{
                display: 'inline-flex',
                borderRadius: 6,
                backgroundColor: 'rgba(255, 255, 255, 0.04)',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                padding: 2,
              }}
            >
              {(['7D', '14D', '30D'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRange(r)}
                  style={{
                    padding: '3px 8px',
                    borderRadius: 4,
                    border: 'none',
                    backgroundColor: range === r ? 'rgba(255, 255, 255, 0.12)' : 'transparent',
                    color: range === r ? '#FFFFFF' : '#B0B0B0',
                    fontSize: 11,
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Clean SVG Area Graph */}
        <div style={{ position: 'relative', width: '100%', overflowX: 'auto' }}>
          <svg
            viewBox={`0 0 ${width} ${height}`}
            style={{ width: '100%', height: 'auto', display: 'block', overflow: 'visible' }}
          >
            <defs>
              <linearGradient id="volumeGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#B9FF66" stopOpacity="0.3" />
                <stop offset="70%" stopColor="#B9FF66" stopOpacity="0.05" />
                <stop offset="100%" stopColor="#B9FF66" stopOpacity="0.0" />
              </linearGradient>

              <linearGradient id="feesGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#B9FF66" stopOpacity="0.3" />
                <stop offset="70%" stopColor="#B9FF66" stopOpacity="0.05" />
                <stop offset="100%" stopColor="#B9FF66" stopOpacity="0.0" />
              </linearGradient>
            </defs>

            {/* Subtle Grid Lines */}
            {[0, 0.33, 0.66, 1].map((pct, idx) => {
              const y = paddingY + (height - paddingY * 2) * (1 - pct);
              const gridVal =
                activeMetric === 'volume'
                  ? `₹${(maxVal * pct).toFixed(0)}L`
                  : `₹${(maxVal * pct).toFixed(0)}`;
              return (
                <g key={idx}>
                  <line
                    x1={paddingX}
                    y1={y}
                    x2={width - paddingX}
                    y2={y}
                    stroke="rgba(255, 255, 255, 0.04)"
                    strokeDasharray="3 3"
                  />
                  <text
                    x={paddingX - 6}
                    y={y + 3}
                    fill="#B0B0B0"
                    fontSize="9"
                    textAnchor="end"
                    fontFamily="inherit"
                  >
                    {gridVal}
                  </text>
                </g>
              );
            })}

            {/* Filled Area */}
            <path
              d={areaD}
              fill={activeMetric === 'volume' ? 'url(#volumeGradient)' : 'url(#feesGradient)'}
            />

            {/* Smooth Curve */}
            <path
              d={pathD}
              fill="none"
              stroke={activeMetric === 'volume' ? '#B9FF66' : '#B9FF66'}
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Hover Points */}
            {points.map((p, i) => {
              const isHovered = hoveredIndex === i;
              return (
                <g
                  key={i}
                  onMouseEnter={() => setHoveredIndex(i)}
                  onMouseLeave={() => setHoveredIndex(null)}
                  style={{ cursor: 'pointer' }}
                >
                  <circle cx={p.x} cy={p.y} r={12} fill="transparent" />
                  <circle
                    cx={p.x}
                    cy={p.y}
                    r={isHovered ? 5 : 2.5}
                    fill={activeMetric === 'volume' ? '#B9FF66' : '#B9FF66'}
                    stroke="#1E1F1E"
                    strokeWidth="1.5"
                  />
                  <text
                    x={p.x}
                    y={height - 4}
                    fill={isHovered ? '#FFFFFF' : '#B0B0B0'}
                    fontSize="9"
                    textAnchor="middle"
                    fontWeight={isHovered ? '700' : '500'}
                  >
                    {p.data.date}
                  </text>
                </g>
              );
            })}

            {/* Tooltip Overlay */}
            {hoveredPoint && (
              <g
                transform={`translate(${Math.min(
                  Math.max(hoveredPoint.x, 90),
                  width - 90,
                )}, ${Math.max(hoveredPoint.y - 42, 16)})`}
                style={{ pointerEvents: 'none' }}
              >
                <rect
                  x="-65"
                  y="-22"
                  width="130"
                  height="38"
                  rx="6"
                  fill="#252625"
                  stroke="rgba(255, 255, 255, 0.12)"
                />
                <text x="0" y="-8" textAnchor="middle" fill="#B0B0B0" fontSize="9" fontWeight="600">
                  {hoveredPoint.data.date} · {hoveredPoint.data.txCount} Orders
                </text>
                <text x="0" y="8" textAnchor="middle" fill="#FFFFFF" fontSize="11" fontWeight="700">
                  {activeMetric === 'volume'
                    ? `₹${hoveredPoint.data.volumeInr.toFixed(1)} Lakhs`
                    : `₹${hoveredPoint.data.feesInr.toLocaleString('en-IN')}`}
                </text>
              </g>
            )}
          </svg>
        </div>
      </div>
    </div>
  );
}
