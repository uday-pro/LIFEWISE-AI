import React from 'react';

interface BrandLogoProps {
  compact?: boolean;
  className?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ compact = false, className = '' }) => {
  return (
    <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <svg
        width={compact ? 28 : 34}
        height={compact ? 28 : 34}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0 drop-shadow-[0_0_12px_rgba(255,255,255,0.28)]"
      >
        <defs>
          <linearGradient id="lwLogoTop" x1="6" y1="4" x2="34" y2="20" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="100%" stopColor="#cbd5e1" />
          </linearGradient>
          <linearGradient id="lwLogoLeft" x1="5" y1="12" x2="20" y2="36" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#e2e8f0" />
            <stop offset="100%" stopColor="#64748b" />
          </linearGradient>
          <linearGradient id="lwLogoRight" x1="20" y1="18" x2="36" y2="36" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="100%" stopColor="#94a3b8" />
          </linearGradient>
        </defs>
        <path d="M20 3L33.5 10.8L27.2 14.5L20 10.4L12.8 14.5L6.5 10.8L20 3Z" fill="url(#lwLogoTop)" />
        <path d="M5.5 12.8L12.2 16.7V25L18.8 28.8V36.5L5.5 28.8V12.8Z" fill="url(#lwLogoLeft)" />
        <path d="M34.5 12.8V28.8L21.2 36.5V28.8L27.8 25V16.7L34.5 12.8Z" fill="url(#lwLogoRight)" />
        <circle cx="20" cy="20" r="3.4" fill="#22d3ee" opacity="0.92" />
      </svg>
      <span className="font-[family-name:var(--font-display)] tracking-[0.06em] text-white text-lg sm:text-[1.22rem] leading-none">
        <strong className="font-bold">LIFEWISE</strong>{' '}
        <span className="font-normal text-white/85">AI</span>
      </span>
    </div>
  );
};
