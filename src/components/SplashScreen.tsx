import React from 'react';

export const SplashScreen: React.FC = () => {
  return (
    <div
      role="status"
      aria-label="Opening Slate"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[var(--bg)] px-6 text-[var(--ink)]"
    >
      <div className="flex flex-col items-center">
        {/* Minimalist Slate Brand Mark */}
        <div className="flex h-20 w-20 items-center justify-center rounded-[24px] border border-[var(--line)] bg-[#0c0c0c] shadow-[var(--sh)]">
          <svg
            viewBox="0 0 512 512"
            aria-hidden="true"
            className="h-14 w-14"
          >
            <rect x="118" y="88" width="276" height="336" rx="30" fill="#F9F9F7" />
            <rect x="118" y="88" width="42" height="336" rx="14" fill="#1E1E1C" />
            <circle cx="352" cy="138" r="17" fill="#FF6B1A" />
            <line
              x1="190"
              y1="180"
              x2="344"
              y2="180"
              stroke="#D8D8D2"
              strokeWidth="14"
              strokeLinecap="round"
            />
            <line
              x1="190"
              y1="236"
              x2="344"
              y2="236"
              stroke="#D8D8D2"
              strokeWidth="14"
              strokeLinecap="round"
            />
            <line
              x1="190"
              y1="292"
              x2="294"
              y2="292"
              stroke="#D8D8D2"
              strokeWidth="14"
              strokeLinecap="round"
            />
            <g transform="translate(332 318) rotate(-38)">
              <rect x="-15" y="-92" width="30" height="128" rx="8" fill="#FF6B1A" />
              <polygon points="-15,36 15,36 0,68" fill="#0C0C0C" />
              <rect x="-15" y="-92" width="30" height="18" rx="5" fill="#0C0C0C" />
            </g>
          </svg>
        </div>

        {/* Wordmark */}
        <div className="mt-6 flex items-baseline gap-1.5">
          <span className="font-serif-display text-4xl font-bold italic tracking-[-1.5px] text-[var(--ink)] sm:text-5xl">
            Slate
          </span>
          <span className="h-2 w-2 rounded-full bg-[var(--or)]" aria-hidden="true" />
        </div>

        {/* Minimalist Hairline Progress Indicator */}
        <div className="mt-6 h-[2px] w-28 overflow-hidden rounded-full bg-[var(--line)]">
          <div className="h-full w-1/2 animate-[slate-splash_1.1s_ease-in-out_infinite] rounded-full bg-[var(--or)]" />
        </div>
      </div>
    </div>
  );
};
