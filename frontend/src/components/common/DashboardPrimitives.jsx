import React, { useEffect, useState } from 'react';
import { BannerNetworkIllustration } from './BlockchainIllustration';

/**
 * Smoothly animates a numeric KPI from 0 to target over 1100ms using
 * the Pulse easing curve, respecting prefers-reduced-motion.
 */
export function CountUpNumber({ value = 0, duration = 1100 }) {
  const target = Number(value) || 0;
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced || target === 0) {
      setDisplay(target);
      return;
    }

    let rafId = null;
    const start = performance.now();
    // Approximation of cubic-bezier(.22, .8, .24, 1) ease-out curve
    const easeOutPulse = (t) => 1 - Math.pow(1 - t, 3.2);

    const tick = (now) => {
      const elapsed = now - start;
      const progress = Math.min(1, elapsed / duration);
      const eased = easeOutPulse(progress);
      setDisplay(Math.round(eased * target));
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [target, duration]);

  return <span className="tabular-nums">{display.toLocaleString()}</span>;
}

/**
 * Consistent 30px Sora page header for dashboard sub-pages.
 */
export function PageHeader({ title, description, actions = null }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div>
        <h2 className="font-display text-[26px] sm:text-[30px] font-bold text-[#0D2B2C] leading-tight tracking-[-0.02em]">
          {title}
        </h2>
        {description && <p className="text-[15px] text-[#5F7A78] mt-1">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-3">{actions}</div>}
    </div>
  );
}

/**
 * Reusable Deep Teal hero banner shared across Admin, Issuer, Holder, and Verifier dashboards.
 */
export function DashboardHeroBanner({
  badge,
  title,
  description,
  actions = null,
  showIllustration = true,
}) {
  return (
    <div className="relative overflow-hidden rounded-[22px] bg-[#0D3B3D] border border-[#145457] p-6 sm:p-8 text-white shadow-card">
      {/* Subtle Mint & Coral floating accents */}
      <div
        className="pointer-events-none absolute -top-14 -right-10 w-44 h-44 rounded-full bg-[#7FD8C4]/15 animate-float-slow"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -bottom-16 right-40 w-28 h-28 rounded-full bg-[#FF6B4A]/20 animate-float-slow-reverse"
        aria-hidden="true"
      />

      <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="space-y-3 max-w-xl">
          {badge && (
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#145457] border border-[#7FD8C4]/30 text-[#CFE9E2] text-xs font-semibold">
              <span className="w-2 h-2 rounded-full bg-[#7FD8C4]" />
              {badge}
            </span>
          )}
          <h2 className="font-display text-[26px] sm:text-[30px] font-bold leading-tight tracking-[-0.02em] text-white">
            {title}
          </h2>
          {description && <p className="text-[#CFE9E2] text-[15px] leading-relaxed">{description}</p>}
          {actions && <div className="flex flex-wrap items-center gap-3 pt-2">{actions}</div>}
        </div>

        {showIllustration && <BannerNetworkIllustration className="w-48 h-32 shrink-0 hidden sm:block" />}
      </div>
    </div>
  );
}

/**
 * Reusable 22px card container with 24px padding and 17px Sora heading.
 */
export function SectionCard({ title, subtitle = null, action = null, children, className = '' }) {
  return (
    <div className={`card-surface p-6 ${className}`}>
      {(title || action) && (
        <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
          <div>
            {title && (
              <h3 className="font-display text-[17px] font-bold text-[#0D2B2C] tracking-[-0.02em]">{title}</h3>
            )}
            {subtitle && <p className="text-xs text-[#5F7A78] mt-0.5">{subtitle}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </div>
  );
}

/**
 * Accessible toggle switch using the 300ms Pulse transition.
 */
export function ToggleSwitch({ checked, onChange, label, id }) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`pc-toggle-track relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent focus-visible:outline-none ${
        checked ? 'bg-[#0D3B3D]' : 'bg-[#D6E5E0]'
      }`}
    >
      <span
        className={`pc-toggle-thumb pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm ${
          checked ? 'translate-x-5' : 'translate-x-0'
        }`}
      />
    </button>
  );
}
