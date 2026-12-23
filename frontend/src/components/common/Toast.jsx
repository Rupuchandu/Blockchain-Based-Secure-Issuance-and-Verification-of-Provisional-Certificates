import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { CountUpNumber } from './DashboardPrimitives';

function getToastContainer() {
  if (typeof document === 'undefined') return null;
  let container = document.getElementById('procertify-toast-root');
  if (!container) {
    container = document.createElement('div');
    container.id = 'procertify-toast-root';
    container.className =
      'fixed top-5 right-5 z-[100] flex flex-col gap-2.5 w-[calc(100%-2.5rem)] max-w-md pointer-events-none';
    document.body.appendChild(container);
  }
  return container;
}

export function AlertBanner({ type = 'info', message, onDismiss = null, duration = null }) {
  const [visible, setVisible] = useState(Boolean(message));

  useEffect(() => {
    if (!message) {
      setVisible(false);
      return undefined;
    }
    setVisible(true);
    const timeoutMs = duration ?? (type === 'error' ? 5500 : 4000);
    if (timeoutMs <= 0) return undefined;

    const timer = window.setTimeout(() => {
      setVisible(false);
      if (onDismiss) onDismiss();
    }, timeoutMs);

    return () => window.clearTimeout(timer);
  }, [message, type, duration, onDismiss]);

  if (!message || !visible) return null;

  const styles = {
    success: 'bg-[#DCF5EE] border-[#7FD8C4] text-[#0B7A60]',
    error: 'bg-[#FFE6DF] border-[#FF6B4A]/50 text-[#C2401F]',
    warning: 'bg-[#FFE6DF] border-[#FF6B4A]/50 text-[#C2401F]',
    info: 'bg-[#FFFFFF] border-[#7FD8C4] text-[#0D3B3D]',
  };

  const handleClose = () => {
    setVisible(false);
    if (onDismiss) onDismiss();
  };

  const toast = (
    <div
      role={type === 'error' ? 'alert' : 'status'}
      className={`pointer-events-auto animate-toast flex items-center justify-between px-4 py-3.5 rounded-[16px] border text-sm font-medium shadow-lg ${
        styles[type] || styles.info
      }`}
    >
      <span className="min-w-0 break-words">{message}</span>
      <button
        type="button"
        onClick={handleClose}
        aria-label="Dismiss notification"
        className="ml-4 shrink-0 opacity-75 hover:opacity-100 px-1.5 py-0.5 rounded-lg"
      >
        ✕
      </button>
    </div>
  );

  const container = getToastContainer();
  return container ? createPortal(toast, container) : toast;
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
