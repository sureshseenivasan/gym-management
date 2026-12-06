import React from 'react';

interface BrandLogoProps {
  gymName?: string;
  compact?: boolean;
}

export function BrandLogo({ gymName = 'IronPulse Athletic', compact = false }: BrandLogoProps) {
  return (
    <div className="flex items-center gap-3 min-w-0">
      <div className="w-9 h-9 rounded-lg bg-[#B6FF00] text-[#111111] flex items-center justify-center shrink-0">
        <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.2">
          <path d="M6.5 7v10M17.5 7v10M3 9.5v5M21 9.5v5M6.5 12h11" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
      {!compact && (
        <span className="font-display text-lg font-bold tracking-tight text-white truncate">
          {gymName}
        </span>
      )}
    </div>
  );
}
