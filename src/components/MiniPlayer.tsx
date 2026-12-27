import React from 'react';
import { Pause, Play, SkipForward } from 'lucide-react';
import type { Track } from '../types/music';
import { ProceduralCover } from './ProceduralCover';

interface MiniPlayerProps {
  track: Track;
  isPlaying: boolean;
  progressPct: number;
  onTogglePlay: () => void;
  onNext: () => void;
  onOpenPlayer: () => void;
}

/** Persistent mini-player docked directly above the Liquid Glass navigation bar */
export const MiniPlayer: React.FC<MiniPlayerProps> = ({
  track,
  isPlaying,
  progressPct,
  onTogglePlay,
  onNext,
  onOpenPlayer,
}) => {
  return (
    <div className="fixed bottom-[78px] left-1/2 z-30 w-[calc(100%-1.5rem)] max-w-[540px] -translate-x-1/2">
      <div
        className="liquid-glass-pill relative flex items-center gap-3 overflow-hidden rounded-full px-3 py-2"
        style={{
          borderColor: 'color-mix(in srgb, var(--aura-primary) 42%, rgba(255,255,255,0.28))',
        }}
      >
        {/* Subtle progress rail along top edge */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 left-0 h-[2px] transition-[width] duration-150"
          style={{
            width: `${Math.max(0, Math.min(100, progressPct))}%`,
            background: 'linear-gradient(90deg, var(--aura-primary), var(--aura-accent))',
          }}
        />

        <button
          type="button"
          onClick={onOpenPlayer}
          aria-label={`Abrir reproductor para ${track.title}`}
          className="flex min-w-0 flex-1 items-center gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50 rounded-xl"
        >
          <ProceduralCover
            title={track.title}
            artist={track.artist}
            coverUrl={track.coverUrl}
            size="sm"
            className="h-10 w-10 shrink-0 rounded-xl"
          />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-white">{track.title}</p>
            <p className="truncate text-xs text-slate-300/80">{track.artist}</p>
          </div>
        </button>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={isPlaying ? `Pausar ${track.title}` : `Reproducir ${track.title}`}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
          >
            {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="ml-0.5 h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={onNext}
            aria-label="Siguiente canción"
            className="flex h-10 w-10 items-center justify-center rounded-full text-slate-200 transition hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
          >
            <SkipForward className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
