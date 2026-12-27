import React, { useId } from 'react';

interface GigaLogoProps {
  size?: number;
  className?: string;
}

/** Crisp original vector Giga Music prism emblem with Liquid Glass squircle & sonic pulse bars */
export const GigaLogo: React.FC<GigaLogoProps> = ({ size = 32, className = '' }) => {
  const uid = useId().replace(/:/g, '');
  const bgId = `gm-bg-${uid}`;
  const prismId = `gm-prism-${uid}`;
  const sheenId = `gm-sheen-${uid}`;
  const rimId = `gm-rim-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 96 96"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 drop-shadow-[0_4px_14px_rgba(0,245,255,0.28)] ${className}`}
    >
      <defs>
        <radialGradient id={bgId} cx="32%" cy="22%" r="88%">
          <stop offset="0%" stopColor="#232952" />
          <stop offset="50%" stopColor="#0c1020" />
          <stop offset="100%" stopColor="#05060b" />
        </radialGradient>
        <linearGradient id={prismId} x1="16" y1="14" x2="82" y2="82" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#00f5ff" />
          <stop offset="30%" stopColor="#3b82f6" />
          <stop offset="58%" stopColor="#a855f7" />
          <stop offset="82%" stopColor="#ff2e93" />
          <stop offset="100%" stopColor="#b8ff2c" />
        </linearGradient>
        <linearGradient id={sheenId} x1="48" y1="2" x2="48" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={rimId} x1="0" y1="0" x2="96" y2="96" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.6" />
          <stop offset="38%" stopColor="#00f5ff" stopOpacity="0.32" />
          <stop offset="72%" stopColor="#a855f7" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#ff2e93" stopOpacity="0.48" />
        </linearGradient>
      </defs>

      <rect width="96" height="96" rx="24" fill={`url(#${bgId})`} />
      <path
        d="M24 3H72C83.598 3 93 12.402 93 24V37C78 43 62 46 48 46C34 46 18 43 3 37V24C3 12.402 12.402 3 24 3Z"
        fill={`url(#${sheenId})`}
      />
      <rect x="2" y="2" width="92" height="92" rx="22" stroke={`url(#${rimId})`} strokeWidth="1.5" />

      {/* Outer G ribbon */}
      <path
        d="M66.5 30.5C61.6 24.8 55 22 47.6 22C32.8 22 21.5 33.6 21.5 48C21.5 62.4 32.8 74 48 74C62.8 74 74 63.4 74 48.2V45.8H49.5"
        stroke={`url(#${prismId})`}
        strokeWidth="9.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Specular crest filament */}
      <path
        d="M63.5 27.6C59.2 23.6 53.8 22 47.6 22C36 22 26.8 29.2 23.2 40"
        stroke="#ffffff"
        strokeWidth="1.6"
        strokeLinecap="round"
        opacity="0.88"
      />

      {/* Acoustic pulse bars inside G bowl */}
      <rect x="36.5" y="43.5" width="3.2" height="9" rx="1.6" fill="#00f5ff" />
      <rect x="42.2" y="38.5" width="3.2" height="19" rx="1.6" fill="#ffffff" />
      <rect x="47.9" y="41.5" width="3.2" height="13" rx="1.6" fill="#ff2e93" />
    </svg>
  );
};
