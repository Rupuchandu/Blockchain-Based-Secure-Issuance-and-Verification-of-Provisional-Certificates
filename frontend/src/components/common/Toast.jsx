import React from 'react';
import { CountUpNumber } from './DashboardPrimitives';

export function AlertBanner({ type = 'info', message, onDismiss = null }) {
  if (!message) return null;
  const styles = {
    success: 'bg-[#DCF5EE] border-[#7FD8C4] text-[#0B7A60]',
    error: 'bg-[#FFE6DF] border-[#FF6B4A]/40 text-[#C2401F]',
    warning: 'bg-[#FFE6DF] border-[#FF6B4A]/40 text-[#C2401F]',
    info: 'bg-[#FFFFFF] border-[#7FD8C4] text-[#0D3B3D]',
  };
  return (
    <div
      role={type === 'error' ? 'alert' : 'status'}
      className={`animate-toast flex items-center justify-between px-4 py-3.5 rounded-[16px] border text-sm font-medium shadow-card ${
        styles[type] || styles.info
      }`}
    >
      <span>{message}</span>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="ml-4 opacity-75 hover:opacity-100 px-1.5 py-0.5 rounded-lg"
        >
          ✕
        </button>
      )}
    </div>
  );
}

export function StatCard({ title, value, subtitle, icon, accent = 'teal', index = 0 }) {
  const iconColors = {
    teal: 'bg-[#DCF5EE] text-[#0B7A60]',
    blue: 'bg-[#DCF5EE] text-[#0D3B3D]',
    green: 'bg-[#DCF5EE] text-[#0B7A60]',
    red: 'bg-[#FFE6DF] text-[#C2401F]',
    amber: 'bg-[#FFE6DF] text-[#C2401F]',
    coral: 'bg-[#FFE6DF] text-[#C2401F]',
    mint: 'bg-[#7FD8C4]/30 text-[#0D3B3D]',
  };
  return (
    <div
      style={{ '--stagger-index': index }}
      className="card-surface card-interactive animate-stagger p-6 flex items-start justify-between gap-4"
    >
      <div className="min-w-0">
        <p className="text-[13px] font-semibold text-[#5F7A78]">{title}</p>
        <p className="font-display text-[32px] font-bold text-[#0D2B2C] mt-1.5 leading-none tracking-[-0.02em]">
          <CountUpNumber value={value ?? 0} />
        </p>
        {subtitle && <p className="text-xs text-[#5F7A78] mt-2">{subtitle}</p>}
      </div>
      <div
        className={`w-12 h-12 rounded-[16px] flex items-center justify-center shrink-0 ${
          iconColors[accent] || iconColors.teal
        }`}
      >
        {icon}
      </div>
    </div>
  );
}
