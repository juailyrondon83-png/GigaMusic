import React, { useMemo, useState } from 'react';
import { buildProceduralPalette, createSeededRandom, hslToHex } from '../audio/colorPalette';

interface ProceduralCoverProps {
  title: string;
  artist: string;
  coverUrl?: string;
  className?: string;
  showMonogram?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

/** 100% original deterministic procedural album artwork using SVG vectors, gradients, and fine grain */
export const ProceduralCover: React.FC<ProceduralCoverProps> = ({
  title,
  artist,
  coverUrl,
  className = '',
  showMonogram = false,
  size = 'md',
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  const art = useMemo(() => {
    const palette = buildProceduralPalette(title, artist);
    const rand = createSeededRandom(`${title}::${artist}`);
    const idSlug = `${Math.floor(rand() * 999999)}`;
    const c1x = 18 + Math.round(rand() * 32);
    const c1y = 14 + Math.round(rand() * 36);
    const c2x = 55 + Math.round(rand() * 34);
    const c2y = 50 + Math.round(rand() * 36);
    const ringR = 24 + Math.round(rand() * 14);
    const ring2R = 14 + Math.round(rand() * 12);
    const angle = Math.round(rand() * 180);
    const waveShift = Math.round(rand() * 20) - 10;
    const monogram = (title.trim().slice(0, 1) || 'G').toUpperCase();
    const darkBg = hslToHex(palette.huePrimary, 38, 10);
    const midBg = hslToHex(palette.hueSecondary, 44, 18);

    const bars = Array.from({ length: 7 }, (_, i) => ({
      x: 18 + i * 10,
      h: 12 + Math.round(rand() * 32),
      opacity: 0.25 + rand() * 0.4,
    }));

    return {
      palette,
      idSlug,
      c1x,
      c1y,
      c2x,
      c2y,
      ringR,
      ring2R,
      angle,
      waveShift,
      monogram,
      darkBg,
      midBg,
      bars,
    };
  }, [title, artist]);

  if (coverUrl && !imgFailed) {
    return (
      <div className={`relative overflow-hidden bg-slate-900 ${className}`}>
        <img
          src={coverUrl}
          alt={`Portada de ${title} por ${artist}`}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(255,255,255,0.14) 0%, transparent 28%, rgba(0,0,0,0.22) 100%)',
          }}
        />
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden select-none ${className}`}
      aria-label={`Arte procedural de ${title}`}
    >
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="xMidYMid slice"
        className="h-full w-full"
        role="img"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`bg-${art.idSlug}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={art.midBg} />
            <stop offset="100%" stopColor={art.darkBg} />
          </linearGradient>
          <radialGradient id={`orb1-${art.idSlug}`} cx={`${art.c1x}%`} cy={`${art.c1y}%`} r="62%">
            <stop offset="0%" stopColor={art.palette.primary} stopOpacity="0.92" />
            <stop offset="55%" stopColor={art.palette.secondary} stopOpacity="0.45" />
            <stop offset="100%" stopColor={art.darkBg} stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`orb2-${art.idSlug}`} cx={`${art.c2x}%`} cy={`${art.c2y}%`} r="58%">
            <stop offset="0%" stopColor={art.palette.accent} stopOpacity="0.72" />
            <stop offset="60%" stopColor={art.palette.primary} stopOpacity="0.2" />
            <stop offset="100%" stopColor={art.darkBg} stopOpacity="0" />
          </radialGradient>
          <linearGradient id={`glass-${art.idSlug}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.42" />
            <stop offset="50%" stopColor={art.palette.accent} stopOpacity="0.14" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0.06" />
          </linearGradient>
          <filter id={`grain-${art.idSlug}`} x="0%" y="0%" width="100%" height="100%">
            <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" stitchTiles="stitch" />
            <feColorMatrix type="saturate" values="0" />
          </filter>
        </defs>

        <rect width="100" height="100" fill={`url(#bg-${art.idSlug})`} />
        <rect width="100" height="100" fill={`url(#orb1-${art.idSlug})`} />
        <rect width="100" height="100" fill={`url(#orb2-${art.idSlug})`} />

        {/* Architectural Liquid Glass geometric prism layers */}
        <g transform={`rotate(${art.angle} 50 50)`} opacity="0.82">
          <circle
            cx="50"
            cy="50"
            r={art.ringR}
            fill="none"
            stroke={`url(#glass-${art.idSlug})`}
            strokeWidth="1.2"
          />
          <circle
            cx="50"
            cy="50"
            r={art.ring2R}
            fill="rgba(255,255,255,0.06)"
            stroke="rgba(255,255,255,0.28)"
            strokeWidth="0.7"
          />
        </g>

        <path
          d={`M -5 ${64 + art.waveShift} Q 25 ${38 - art.waveShift} 55 ${62 + art.waveShift} T 105 ${52 - art.waveShift} L 105 105 L -5 105 Z`}
          fill="rgba(255,255,255,0.08)"
          stroke="rgba(255,255,255,0.18)"
          strokeWidth="0.6"
        />

        {size !== 'sm' && (
          <g opacity="0.55">
            {art.bars.map((b, i) => (
              <rect
                key={i}
                x={b.x}
                y={82 - b.h}
                width="3.2"
                height={b.h}
                rx="1.6"
                fill="rgba(255,255,255,0.7)"
                opacity={b.opacity}
              />
            ))}
          </g>
        )}

        {/* Fine tactile grain */}
        <rect width="100" height="100" filter={`url(#grain-${art.idSlug})`} opacity="0.06" />

        {/* Specular upper rim */}
        <rect
          x="1"
          y="1"
          width="98"
          height="98"
          rx="10"
          fill="none"
          stroke="rgba(255,255,255,0.18)"
          strokeWidth="0.8"
        />
      </svg>

      {showMonogram && (
        <span
          className="font-display pointer-events-none absolute inset-0 flex items-center justify-center font-semibold tracking-tight text-white/90 drop-shadow-[0_4px_16px_rgba(0,0,0,0.45)]"
          style={{ fontSize: size === 'lg' ? '4.5rem' : size === 'md' ? '2rem' : '1.1rem' }}
        >
          {art.monogram}
        </span>
      )}
    </div>
  );
};
