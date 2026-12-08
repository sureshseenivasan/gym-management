import React, { useState } from 'react';

interface BrandLogoProps {
  gymName?: string;
  compact?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export function BrandLogo({ gymName = 'F and F', compact = false, size = 'md' }: BrandLogoProps) {
  const [logoFailed, setLogoFailed] = useState(false);

  const boxSize =
    size === 'lg' ? 'w-12 h-12 rounded-xl' : size === 'sm' ? 'w-8 h-8 rounded-lg' : 'w-10 h-10 rounded-xl';

  return (
    <div className="flex items-center gap-3 min-w-0">
      <div
        className={`${boxSize} border border-sky-400/30 bg-[#0D131E] flex items-center justify-center shrink-0 overflow-hidden shadow-md shadow-sky-950/30`}
      >
        {!logoFailed ? (
          <img
            src="/assets/aistudio/image_676dfa9e.png"
            alt={`${gymName} emblem logo`}
            referrerPolicy="no-referrer"
            onError={() => setLogoFailed(true)}
            className="w-full h-full object-cover scale-110"
          />
        ) : (
          <svg
            viewBox="0 0 24 24"
            className="w-5 h-5 text-sky-400"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <path
              d="M12 3l7 3v5c0 4.8-3 8.8-7 10-4-1.2-7-5.2-7-10V6l7-3z"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        )}
      </div>
      {!compact && (
        <span className="font-display text-lg font-bold tracking-tight text-slate-100 truncate">
          {gymName}
        </span>
      )}
    </div>
  );
}
