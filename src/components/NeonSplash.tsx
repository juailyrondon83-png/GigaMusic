import React, { useEffect, useState } from 'react';

interface NeonSplashProps {
  onComplete: () => void;
  canSkip?: boolean;
}

/** Cinematic prismatic Liquid Glass "G" entrance with orbital crystal rings, sonic ripples & kinetic wordmark */
export const NeonSplash: React.FC<NeonSplashProps> = ({ onComplete, canSkip = true }) => {
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    const startExit = window.setTimeout(() => setExiting(true), 2150);
    const finish = window.setTimeout(() => onComplete(), 2620);
    return () => {
      window.clearTimeout(startExit);
      window.clearTimeout(finish);
    };
  }, [onComplete]);

  const handleSkip = () => {
    if (exiting) return;
    setExiting(true);
    window.setTimeout(() => onComplete(), 400);
  };

  return (
    <div
      role="status"
      aria-label="Cargando Giga Music"
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden bg-[#04050a] ${
        exiting ? 'splash-exit pointer-events-none' : ''
      }`}
    >
      {/* Rotating deep prismatic aurora backdrop */}
      <div
        aria-hidden="true"
        className="splash-vortex pointer-events-none absolute h-[560px] w-[560px] rounded-full blur-[110px]"
        style={{
          background:
            'conic-gradient(from 0deg, rgba(0,245,255,0.28), rgba(59,130,246,0.26), rgba(147,51,234,0.34), rgba(255,46,147,0.28), rgba(184,255,44,0.2), rgba(0,245,255,0.28))',
        }}
      />

      {/* Acoustic expanding crystal ripple rings */}
      <div aria-hidden="true" className="pointer-events-none absolute flex items-center justify-center">
        <span className="splash-ripple absolute h-48 w-48 rounded-full border border-cyan-300/35" />
        <span
          className="splash-ripple absolute h-48 w-48 rounded-full border border-fuchsia-400/30"
          style={{ animationDelay: '0.45s' }}
        />
      </div>

      {/* Main crystal emblem stage */}
      <div className="splash-g-wrap relative z-10 flex flex-col items-center">
        <div className="splash-g-float relative flex items-center justify-center">
          {/* Outer frosted Liquid Glass disc behind G */}
          <div
            aria-hidden="true"
            className="absolute h-48 w-48 rounded-[56px] border border-white/18 bg-white/[0.04] shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_32px_90px_-18px_rgba(0,245,255,0.35)] backdrop-blur-2xl sm:h-60 sm:w-60 sm:rounded-[68px]"
          />

          <svg
            viewBox="0 0 320 320"
            className="relative h-56 w-56 sm:h-72 sm:w-72"
            fill="none"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="gmSplashPrism" x1="44" y1="42" x2="276" y2="276" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#00f5ff" />
                <stop offset="28%" stopColor="#3b82f6" />
                <stop offset="56%" stopColor="#a855f7" />
                <stop offset="80%" stopColor="#ff2e93" />
                <stop offset="100%" stopColor="#b8ff2c" />
              </linearGradient>
              <linearGradient id="gmSplashInner" x1="274" y1="54" x2="48" y2="270" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#c4ff4d" />
                <stop offset="46%" stopColor="#00f5ff" />
                <stop offset="100%" stopColor="#ff2e93" />
              </linearGradient>
              <linearGradient id="gmOrbitA" x1="20" y1="160" x2="300" y2="160" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#00f5ff" stopOpacity="0.85" />
                <stop offset="50%" stopColor="#a855f7" stopOpacity="0" />
                <stop offset="100%" stopColor="#ff2e93" stopOpacity="0.7" />
              </linearGradient>
              <filter id="gmSplashGlow" x="-45%" y="-45%" width="190%" height="190%">
                <feGaussianBlur stdDeviation="12" result="bWide" />
                <feGaussianBlur stdDeviation="4" result="bTight" />
                <feMerge>
                  <feMergeNode in="bWide" />
                  <feMergeNode in="bTight" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {/* Counter-rotating orbital light arcs */}
            <circle
              cx="160"
              cy="160"
              r="142"
              stroke="url(#gmOrbitA)"
              strokeWidth="1.5"
              strokeDasharray="190 250 110 340"
              strokeLinecap="round"
              className="splash-orbit-cw"
              opacity="0.78"
            />
            <circle
              cx="160"
              cy="160"
              r="128"
              stroke="rgba(255,255,255,0.22)"
              strokeWidth="1"
              strokeDasharray="60 220 90 310"
              strokeLinecap="round"
              className="splash-orbit-ccw"
              opacity="0.65"
            />

            {/* Layer 1: Wide diffused prismatic G ribbon */}
            <g filter="url(#gmSplashGlow)">
              <path
                className="splash-g-stroke"
                d="M222 100C205 80 183 71 158 71C108 71 70 110 70 160C70 210 108 249 160 249C210 249 248 214 248 162V152H160"
                stroke="url(#gmSplashPrism)"
                strokeWidth="26"
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity="0.88"
              />
            </g>

            {/* Layer 2: Counter-spectrum inner bevel */}
            <path
              className="splash-g-stroke"
              d="M222 100C205 80 183 71 158 71C108 71 70 110 70 160C70 210 108 249 160 249C210 249 248 214 248 162V152H160"
              stroke="url(#gmSplashInner)"
              strokeWidth="8.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              style={{ animationDelay: '0.18s' }}
            />

            {/* Layer 3: Razor-sharp specular crest */}
            <path
              className="splash-g-stroke"
              d="M214 93C198 78 179 71 158 71C118 71 86 96 75 134"
              stroke="#ffffff"
              strokeWidth="3"
              strokeLinecap="round"
              opacity="0.92"
              style={{ animationDelay: '0.32s' }}
            />

            {/* Animated sonic pulse equalizer bars inside the G bowl */}
            <g className="splash-bars-enter">
              <rect
                x="124"
                y="144"
                width="10"
                height="32"
                rx="5"
                fill="#00f5ff"
                className="splash-eq-bar"
                style={{ animationDelay: '0.45s', transformOrigin: '129px 160px' }}
              />
              <rect
                x="142"
                y="128"
                width="10"
                height="64"
                rx="5"
                fill="#ffffff"
                className="splash-eq-bar"
                style={{ animationDelay: '0.58s', transformOrigin: '147px 160px' }}
              />
              <rect
                x="160"
                y="138"
                width="10"
                height="44"
                rx="5"
                fill="#ff2e93"
                className="splash-eq-bar"
                style={{ animationDelay: '0.7s', transformOrigin: '165px 160px' }}
              />
            </g>
          </svg>
        </div>

        {/* Kinetic Wordmark Reveal */}
        <div className="splash-wordmark mt-6 text-center">
          <div className="font-display flex items-baseline justify-center gap-2 text-3xl font-bold tracking-tight sm:text-4xl">
            <span className="text-white drop-shadow-[0_4px_20px_rgba(255,255,255,0.2)]">Giga</span>
            <span className="giga-text-gradient font-semibold">Music</span>
          </div>
          <p className="mt-2 text-[11px] font-medium uppercase tracking-[0.28em] text-slate-300/70">
            Liquid Glass Audio
          </p>
        </div>
      </div>

      {canSkip && (
        <button
          type="button"
          onClick={handleSkip}
          className="liquid-glass-subtle absolute bottom-8 z-20 min-h-[40px] whitespace-nowrap rounded-full px-5 text-xs font-medium text-slate-200 transition hover:bg-white/14 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50"
        >
          Omitir intro
        </button>
      )}
    </div>
  );
};
