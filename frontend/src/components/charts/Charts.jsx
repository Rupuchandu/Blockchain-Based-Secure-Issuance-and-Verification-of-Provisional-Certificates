import React, { useState } from 'react';

export function VerificationActivityChart({ data = [] }) {
  const [hovered, setHovered] = useState(null);
  const slice = data.slice(-14);
  const maxVal = Math.max(
    1,
    ...slice.map((d) => Number(d.valid_count || 0) + Number(d.failed_count || 0))
  );

  if (slice.length === 0) {
    return (
      <p className="text-sm text-[#5F7A78] py-10 text-center">
        No verification activity recorded for this range.
      </p>
    );
  }

  const chartWidth = Math.max(420, slice.length * 36);

  return (
    <div className="relative">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5F7A78] mb-3">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <span className="w-2.5 h-2.5 rounded-full bg-[#0D3B3D]" /> Valid Verifications
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium">
            <span className="w-2.5 h-2.5 rounded-full bg-[#FF6B4A]" /> Failed Verifications
          </span>
        </div>
        {hovered && (
          <span className="px-2.5 py-1 rounded-full bg-[#EEF5F2] border border-[#D6E5E0] text-[#0D2B2C] font-semibold">
            {hovered.day}: {hovered.valid} valid • {hovered.failed} failed
          </span>
        )}
      </div>
      <div className="w-full overflow-x-auto">
        <svg viewBox={`0 0 ${chartWidth} 180`} className="w-full h-48">
          <line x1="20" y1="145" x2={chartWidth - 10} y2="145" stroke="#D6E5E0" />
          <line x1="20" y1="88" x2={chartWidth - 10} y2="88" stroke="#D6E5E0" strokeDasharray="3 4" strokeOpacity="0.6" />
          <line x1="20" y1="32" x2={chartWidth - 10} y2="32" stroke="#D6E5E0" strokeDasharray="3 4" strokeOpacity="0.6" />
          {slice.map((item, idx) => {
            const valid = Number(item.valid_count || 0);
            const failed = Number(item.failed_count || 0);
            const validH = (valid / maxVal) * 115;
            const failedH = (failed / maxVal) * 115;
            const x = 28 + idx * 34;
            const isHovered = hovered?.day === item.day;
            return (
              <g
                key={item.day}
                onMouseEnter={() => setHovered({ day: item.day, valid, failed })}
                onMouseLeave={() => setHovered(null)}
                className="cursor-pointer"
              >
                <rect
                  x={x - 2}
                  y={20}
                  width="28"
                  height="130"
                  rx="6"
                  fill={isHovered ? '#EEF5F2' : 'transparent'}
                />
                <rect
                  x={x}
                  y={145 - validH}
                  width="11"
                  height={Math.max(3, validH)}
                  rx="4"
                  fill={isHovered ? '#145457' : '#0D3B3D'}
                  className="animate-chart-bar"
                  style={{ animationDelay: `${idx * 35}ms` }}
                >
                  <title>{`${item.day}: ${valid} valid`}</title>
                </rect>
                <rect
                  x={x + 13}
                  y={145 - failedH}
                  width="11"
                  height={Math.max(3, failedH)}
                  rx="4"
                  fill="#FF6B4A"
                  className="animate-chart-bar"
                  style={{ animationDelay: `${idx * 35 + 40}ms` }}
                >
                  <title>{`${item.day}: ${failed} failed`}</title>
                </rect>
                <text
                  x={x + 12}
                  y="163"
                  textAnchor="middle"
                  fill="#5F7A78"
                  fontSize="9"
                  fontFamily="Manrope, sans-serif"
                >
                  {item.day.slice(5)}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

export function IssuanceTrendChart({ data = [] }) {
  const [hovered, setHovered] = useState(null);
  const slice = data.slice(-14);
  const maxVal = Math.max(1, ...slice.map((d) => Number(d.issued_count || 0)));

  if (slice.length === 0) {
    return (
      <p className="text-sm text-[#5F7A78] py-10 text-center">
        No issuance records for this period.
      </p>
    );
  }

  const width = 460;
  const height = 175;
  const coords = slice.map((item, idx) => {
    const x = 24 + (idx / Math.max(1, slice.length - 1)) * (width - 48);
    const y = 135 - (Number(item.issued_count || 0) / maxVal) * 102;
    return { x, y, item };
  });

  const points = coords.map((c) => `${c.x},${c.y}`);
  const areaPoints = `24,135 ${points.join(' ')} ${width - 24},135`;

  return (
    <div className="relative">
      <div className="flex items-center justify-between text-xs text-[#5F7A78] mb-2 min-h-[24px]">
        <span className="inline-flex items-center gap-1.5 font-medium">
          <span className="w-2.5 h-2.5 rounded-full bg-[#7FD8C4] border border-[#0D3B3D]" /> Credentials Issued
        </span>
        {hovered && (
          <span className="px-2.5 py-0.5 rounded-full bg-[#DCF5EE] text-[#0B7A60] font-semibold">
            {hovered.day}: {hovered.issued_count} issued
          </span>
        )}
      </div>
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-44">
        <defs>
          <linearGradient id="pulseIssuanceGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#7FD8C4" stopOpacity="0.48" />
            <stop offset="100%" stopColor="#7FD8C4" stopOpacity="0.03" />
          </linearGradient>
        </defs>
        <line x1="20" y1="135" x2={width - 20} y2="135" stroke="#D6E5E0" />
        <line x1="20" y1="84" x2={width - 20} y2="84" stroke="#D6E5E0" strokeDasharray="3 4" strokeOpacity="0.6" />
        <polygon points={areaPoints} fill="url(#pulseIssuanceGrad)" />
        <polyline
          fill="none"
          stroke="#0D3B3D"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={points.join(' ')}
          className="animate-chart-line"
        />
        {coords.map(({ x, y, item }, idx) => {
          const active = hovered?.day === item.day;
          return (
            <g
              key={item.day}
              onMouseEnter={() => setHovered(item)}
              onMouseLeave={() => setHovered(null)}
              className="cursor-pointer"
            >
              <circle cx={x} cy={y} r={10} fill="transparent" />
              <circle
                cx={x}
                cy={y}
                r={active ? 5.5 : 3.8}
                fill={active ? '#FF6B4A' : '#7FD8C4'}
                stroke="#0D3B3D"
                strokeWidth="2"
              >
                <title>{`${item.day}: ${item.issued_count} issued`}</title>
              </circle>
              {idx % 3 === 0 && (
                <text
                  x={x}
                  y="156"
                  textAnchor="middle"
                  fill="#5F7A78"
                  fontSize="9"
                  fontFamily="Manrope, sans-serif"
                >
                  {item.day.slice(5)}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function FailureDistributionChart({ data = [] }) {
  if (!data || data.length === 0) {
    return (
      <p className="text-sm text-[#5F7A78] py-8 text-center">
        No failed verifications recorded in this range.
      </p>
    );
  }
  const total = data.reduce((acc, item) => acc + Number(item.count || 0), 0) || 1;
  return (
    <div className="space-y-3.5">
      {data.map((item) => {
        const pct = Math.round((Number(item.count || 0) / total) * 100);
        return (
          <div key={item.failure_category}>
            <div className="flex justify-between text-xs font-semibold mb-1.5">
              <span className="text-[#0D2B2C]">{item.failure_category.replace(/_/g, ' ')}</span>
              <span className="text-[#5F7A78] tabular-nums">
                {item.count} ({pct}%)
              </span>
            </div>
            <div className="w-full h-2.5 bg-[#FFE6DF] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#FF6B4A] rounded-full transition-all duration-500 ease-[cubic-bezier(.22,.8,.24,1)]"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
