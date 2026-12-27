import React, { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Bookmark,
  Check,
  DownloadCloud,
  ListMusic,
  Loader2,
  Mic2,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Share2,
  Shuffle,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { formatTime } from '../offline/offlineUtils';
import { GlassSurface } from '../glass/GlassSurface';
import { KaraokeView } from '../components/KaraokeView';
import { ProceduralCover } from '../components/ProceduralCover';
import { SpectrumVisualizer } from '../components/SpectrumVisualizer';
import type {
  AudioPalette,
  KaraokeFontSize,
  OfflineState,
  RepeatMode,
  SleepTimerOption,
  Track,
  UserPreferences,
} from '../types/music';

export type PlayerPanel = 'cover' | 'karaoke' | 'queue';

interface MusicViewProps {
  track: Track;
  queue: Track[];
  palette: AudioPalette;
  isPlaying: boolean;
  currentTimeSec: number;
  durationSec: number;
  volume: number;
  muted: boolean;
  shuffle: boolean;
  repeatMode: RepeatMode;
  playbackRate: number;
  isSaved: boolean;
  offline: OfflineState;
  preferences: UserPreferences;
  panel: PlayerPanel;
  karaokeFullscreen: boolean;
  sleepTimer: SleepTimerOption;
  onChangePanel: (panel: PlayerPanel) => void;
  onToggleKaraokeFullscreen: () => void;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (timeSec: number) => void;
  onChangeVolume: (vol: number) => void;
  onToggleMute: () => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onChangeSpeed: (rate: number) => void;
  onToggleSave: (track: Track) => void;
  onDownload: (track: Track) => void;
  onSelectTrackFromQueue: (track: Track) => void;
  onMoveQueueItem: (index: number, delta: -1 | 1) => void;
  onRemoveQueueItem: (index: number) => void;
  onOpenEqualizer: () => void;
  onOpenShareCard: () => void;
  onUpdatePrefs: (patch: Partial<UserPreferences>) => void;
  lyricsLoading?: boolean;
  onImportLrc?: (lrcContent: string) => void;
}

const SPEED_OPTIONS = [0.75, 1, 1.25, 1.5];

/** Flagship chromatically tinted Player view with micro-parallax cover, Karaoke, Queue & Visualizer */
export const MusicView: React.FC<MusicViewProps> = ({
  track,
  queue,
  palette,
  isPlaying,
  currentTimeSec,
  durationSec,
  volume,
  muted,
  shuffle,
  repeatMode,
  playbackRate,
  isSaved,
  offline,
  preferences,
  panel,
  karaokeFullscreen,
  sleepTimer,
  onChangePanel,
  onToggleKaraokeFullscreen,
  onTogglePlay,
  onPrev,
  onNext,
  onSeek,
  onChangeVolume,
  onToggleMute,
  onToggleShuffle,
  onCycleRepeat,
  onChangeSpeed,
  onToggleSave,
  onDownload,
  onSelectTrackFromQueue,
  onMoveQueueItem,
  onRemoveQueueItem,
  onOpenEqualizer,
  onOpenShareCard,
  onUpdatePrefs,
  lyricsLoading = false,
  onImportLrc,
}) => {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const coverRef = useRef<HTMLDivElement>(null);

  const safeDuration = Math.max(1, durationSec || track.durationSec || 1);
  const clampedTime = Math.min(safeDuration, Math.max(0, currentTimeSec));

  const handleCoverMove: React.PointerEventHandler<HTMLDivElement> = (e) => {
    if (preferences.reducedMotion || !coverRef.current) return;
    const rect = coverRef.current.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / Math.max(1, rect.width) - 0.5;
    const ny = (e.clientY - rect.top) / Math.max(1, rect.height) - 0.5;
    setTilt({ rx: -ny * 9, ry: nx * 11 });
  };

  return (
    <div className="space-y-5 pb-8">
      {/* Mode switcher: Portada / Karaoke / Cola */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Modo del reproductor"
          className="liquid-glass-subtle inline-flex items-center gap-1 rounded-full p-1"
        >
          {(
            [
              { id: 'cover', label: 'Portada' },
              { id: 'karaoke', label: 'Karaoke', icon: Mic2 },
              { id: 'queue', label: `Cola (${queue.length})`, icon: ListMusic },
            ] as const
          ).map((item) => {
            const active = panel === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onChangePanel(item.id)}
                className={`flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-full px-4 text-xs font-medium transition ${
                  active
                    ? 'bg-white text-slate-950 shadow'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {'icon' in item && item.icon && <item.icon className="h-3.5 w-3.5" />}
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenEqualizer}
            aria-label="Abrir motor de masterización y ecualizador"
            className="liquid-glass-subtle flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-xs font-medium text-slate-100 transition hover:bg-white/14"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-cyan-300" />
            <span>
              {preferences.masteringMode === 'vocal'
                ? 'Vocal HD'
                : preferences.masteringMode === 'bass'
                ? 'Bajos HD'
                : preferences.masteringMode === 'spatial'
                ? '3D HD'
                : preferences.masteringMode === 'bypass'
                ? 'EQ'
                : 'Estudio HD'}
              {sleepTimer !== 'off' ? ' · Timer' : ''}
            </span>
          </button>
          <button
            type="button"
            onClick={onOpenShareCard}
            aria-label="Compartir tarjeta de canción"
            className="liquid-glass-subtle flex h-10 w-10 items-center justify-center rounded-full text-slate-100 transition hover:bg-white/12"
          >
            <Share2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Main Chromatically Tinted Liquid Glass Player Deck */}
      <GlassSurface
        className="relative overflow-hidden rounded-[32px] p-5 sm:p-8"
        style={{
          background: `linear-gradient(155deg, ${palette.primary}38 0%, rgba(12,15,28,0.58) 52%, ${palette.secondary}2e 100%)`,
          borderColor: `${palette.primary}60`,
          boxShadow: `inset 0 1px 0 rgba(255,255,255,0.34), inset 0 -1px 0 rgba(255,255,255,0.08), 0 36px 84px -26px ${palette.primary}70`,
        }}
      >
        {track.coverUrl && (
          <img
            src={track.coverUrl}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute -inset-12 h-[calc(100%+6rem)] w-[calc(100%+6rem)] scale-110 object-cover opacity-[0.26] blur-[54px] saturate-[1.9]"
          />
        )}
        <div aria-hidden="true" className="giga-sheen-sweep" />
        <div className="relative z-10 grid items-center gap-8 lg:grid-cols-[1fr_1.05fr]">
          {/* Left: Cover / Karaoke / Queue Stage */}
          <div className="min-w-0">
            {panel === 'karaoke' ? (
              <KaraokeView
                track={track}
                currentTimeSec={clampedTime}
                palette={palette}
                fontSize={preferences.karaokeFontSize}
                offsetMs={preferences.karaokeOffsetMs}
                showTranslations={preferences.showTranslations}
                isFullscreen={karaokeFullscreen}
                lyricsLoading={lyricsLoading}
                onSeek={onSeek}
                onChangeFontSize={(size: KaraokeFontSize) =>
                  onUpdatePrefs({ karaokeFontSize: size })
                }
                onChangeOffset={(offsetMs: number) =>
                  onUpdatePrefs({ karaokeOffsetMs: offsetMs })
                }
                onToggleTranslations={() =>
                  onUpdatePrefs({ showTranslations: !preferences.showTranslations })
                }
                onToggleFullscreen={onToggleKaraokeFullscreen}
                onBackToCover={() => onChangePanel('cover')}
                onImportLrc={onImportLrc}
              />
            ) : panel === 'queue' ? (
              <div className="space-y-2">
                <p className="font-display mb-3 text-base font-semibold text-white">
                  Cola de reproducción
                </p>
                <div className="no-scrollbar max-h-[380px] space-y-2 overflow-y-auto pr-1">
                  {queue.map((item, idx) => {
                    const active = item.id === track.id;
                    return (
                      <div
                        key={`${item.id}-${idx}`}
                        className={`flex items-center gap-3 rounded-2xl border px-3 py-2 transition ${
                          active
                            ? 'border-white/25 bg-white/12'
                            : 'border-white/8 bg-white/[0.04] hover:bg-white/[0.08]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => onSelectTrackFromQueue(item)}
                          className="flex min-w-0 flex-1 items-center gap-3 text-left"
                        >
                          <ProceduralCover
                            title={item.title}
                            artist={item.artist}
                            coverUrl={item.coverUrl}
                            size="sm"
                            className="h-10 w-10 shrink-0 rounded-lg"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium text-white">{item.title}</p>
                            <p className="truncate text-xs text-slate-300/80">{item.artist}</p>
                          </div>
                        </button>
                        <div className="flex shrink-0 items-center gap-0.5">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => onMoveQueueItem(idx, -1)}
                            aria-label={`Subir ${item.title} en la cola`}
                            className="flex h-8 w-8 items-center justify-center rounded-full text-slate-300 hover:bg-white/12 disabled:opacity-30"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === queue.length - 1}
                            onClick={() => onMoveQueueItem(idx, 1)}
                            aria-label={`Bajar ${item.title} en la cola`}
                            className="flex h-8 w-8 items-center justify-center rounded-full text-slate-300 hover:bg-white/12 disabled:opacity-30"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={queue.length <= 1}
                            onClick={() => onRemoveQueueItem(idx)}
                            aria-label={`Quitar ${item.title} de la cola`}
                            className="flex h-8 w-8 items-center justify-center rounded-full text-slate-300 hover:bg-rose-500/20 hover:text-rose-200 disabled:opacity-30"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center">
                <div
                  ref={coverRef}
                  onPointerMove={handleCoverMove}
                  onPointerLeave={() => setTilt({ rx: 0, ry: 0 })}
                  className="relative w-full max-w-[340px] transition-transform duration-200"
                  style={{
                    transform: `perspective(900px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
                  }}
                >
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -inset-5 rounded-[40px] opacity-50 blur-3xl transition-colors duration-700"
                    style={{
                      background: `radial-gradient(circle, ${palette.primary}cc 0%, ${palette.secondary}66 58%, transparent 100%)`,
                    }}
                  />
                  <ProceduralCover
                    title={track.title}
                    artist={track.artist}
                    coverUrl={track.coverUrl}
                    size="lg"
                    showMonogram={!track.coverUrl}
                    className="relative aspect-square w-full rounded-[28px] shadow-[0_34px_68px_-18px_rgba(0,0,0,0.75)] ring-1 ring-white/35"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Right: Metadata, Visualizer & Transport Controls */}
          <div className="flex flex-col justify-between space-y-6">
            <div>
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-300/85">
                    <span>
                      {track.album} · {track.year} · {track.genre}
                    </span>
                    {track.isFullLength || track.isLocalFile ? (
                      <span className="rounded-full bg-lime-400/15 px-2 py-0.5 text-[10px] font-semibold text-lime-300 ring-1 ring-lime-300/30">
                        Canción completa
                      </span>
                    ) : (
                      <a
                        href={`https://music.youtube.com/search?q=${encodeURIComponent(`${track.title} ${track.artist}`)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded-full bg-amber-400/15 px-2 py-0.5 text-[10px] font-semibold text-amber-200 ring-1 ring-amber-300/30 transition hover:bg-amber-400/25"
                      >
                        Preview 30s · Completa ↗
                      </a>
                    )}
                  </p>
                  <h1 className="font-display mt-1.5 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                    {track.title}
                  </h1>
                  <p className="mt-1 text-base text-slate-200/85">{track.artist}</p>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onToggleSave(track)}
                    aria-label={isSaved ? 'Quitar de guardados' : 'Guardar canción'}
                    aria-pressed={isSaved}
                    className={`flex h-11 w-11 items-center justify-center rounded-full border border-white/14 transition hover:bg-white/14 ${
                      isSaved ? 'bg-white/15 text-cyan-300' : 'bg-white/6 text-slate-200'
                    }`}
                  >
                    <Bookmark className="h-4 w-4" fill={isSaved ? 'currentColor' : 'none'} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDownload(track)}
                    disabled={offline.status === 'downloading'}
                    aria-label={
                      offline.status === 'offline'
                        ? 'Disponible sin conexión'
                        : 'Descargar para escuchar sin conexión'
                    }
                    className={`flex h-11 w-11 items-center justify-center rounded-full border border-white/14 transition hover:bg-white/14 ${
                      offline.status === 'offline'
                        ? 'bg-lime-400/15 text-lime-300'
                        : 'bg-white/6 text-slate-200'
                    }`}
                  >
                    {offline.status === 'downloading' ? (
                      <Loader2 className="h-4 w-4 animate-spin text-cyan-300" />
                    ) : offline.status === 'offline' ? (
                      <Check className="h-4 w-4" />
                    ) : (
                      <DownloadCloud className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              {/* Reactive Canvas Spectrum */}
              <div className="mt-5 rounded-2xl border border-white/10 bg-black/25 px-3 py-2">
                <SpectrumVisualizer
                  isPlaying={isPlaying}
                  palette={palette}
                  height={62}
                  bars={38}
                  reducedMotion={preferences.reducedMotion}
                />
              </div>
            </div>

            {/* Scrub Bar */}
            <div>
              <label htmlFor="track-scrub-slider" className="sr-only">
                Progreso de reproducción
              </label>
              <input
                id="track-scrub-slider"
                type="range"
                min={0}
                max={safeDuration}
                step={0.1}
                value={clampedTime}
                onChange={(e) => onSeek(Number(e.target.value))}
                className="aura-slider w-full"
                style={{
                  background: `linear-gradient(90deg, ${palette.primary} 0%, ${palette.accent} ${(clampedTime / safeDuration) * 100}%, rgba(255,255,255,0.16) ${(clampedTime / safeDuration) * 100}%)`,
                }}
              />
              <div className="font-mono-num mt-2 flex justify-between text-xs text-slate-300/85">
                <span>{formatTime(clampedTime)}</span>
                <span>{formatTime(safeDuration)}</span>
              </div>
            </div>

            {/* Main Transport Controls */}
            <div className="flex items-center justify-between gap-2 sm:justify-center sm:gap-5">
              <button
                type="button"
                onClick={onToggleShuffle}
                aria-pressed={shuffle}
                aria-label="Activar o desactivar aleatorio"
                className={`flex h-11 w-11 items-center justify-center rounded-full transition hover:bg-white/12 ${
                  shuffle ? 'text-white' : 'text-slate-400'
                }`}
              >
                <Shuffle className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={onPrev}
                aria-label="Canción anterior"
                className="flex h-12 w-12 items-center justify-center rounded-full bg-white/8 text-white transition hover:bg-white/18 active:scale-95"
              >
                <SkipBack className="h-5 w-5" />
              </button>

              <button
                type="button"
                onClick={onTogglePlay}
                aria-label={isPlaying ? 'Pausar reproducción' : 'Iniciar reproducción'}
                className="flex h-16 w-16 items-center justify-center rounded-full bg-white text-slate-950 shadow-[0_12px_32px_rgba(0,0,0,0.45)] transition hover:scale-105 active:scale-95"
                style={{
                  boxShadow: `0 12px 34px -8px ${palette.primary}cc`,
                }}
              >
                {isPlaying ? <Pause className="h-7 w-7" /> : <Play className="ml-0.5 h-7 w-7" />}
              </button>

              <button
                type="button"
                onClick={onNext}
                aria-label="Siguiente canción"
                className="flex h-12 w-12 items-center justify-center rounded-full bg-white/8 text-white transition hover:bg-white/18 active:scale-95"
              >
                <SkipForward className="h-5 w-5" />
              </button>

              <button
                type="button"
                onClick={onCycleRepeat}
                aria-label={`Modo repetición: ${repeatMode}`}
                className={`flex h-11 w-11 items-center justify-center rounded-full transition hover:bg-white/12 ${
                  repeatMode !== 'off' ? 'text-white' : 'text-slate-400'
                }`}
              >
                {repeatMode === 'one' ? (
                  <Repeat1 className="h-4 w-4" />
                ) : (
                  <Repeat className="h-4 w-4" />
                )}
              </button>
            </div>

            {/* Secondary Controls: Volume & Speed */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-4">
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={onToggleMute}
                  aria-label={muted ? 'Activar sonido' : 'Silenciar'}
                  className="flex h-9 w-9 items-center justify-center rounded-full text-slate-200 hover:bg-white/12"
                >
                  {muted || volume === 0 ? (
                    <VolumeX className="h-4 w-4" />
                  ) : (
                    <Volume2 className="h-4 w-4" />
                  )}
                </button>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={muted ? 0 : volume}
                  aria-label="Volumen"
                  onChange={(e) => onChangeVolume(Number(e.target.value))}
                  className="aura-slider w-24 sm:w-28"
                />
              </div>

              <div className="flex items-center gap-1 rounded-full bg-white/6 p-1">
                {SPEED_OPTIONS.map((rate) => (
                  <button
                    key={rate}
                    type="button"
                    onClick={() => onChangeSpeed(rate)}
                    className={`font-mono-num min-h-[30px] rounded-full px-2.5 text-[11px] font-medium transition ${
                      playbackRate === rate
                        ? 'bg-white text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {rate}x
                  </button>
                ))}
              </div>
            </div>

            <p className="text-[11px] text-slate-400">
              Atajos: Espacio reproducir/pausar · ← / → saltar 5s · M silenciar · K karaoke
            </p>
          </div>
        </div>
      </GlassSurface>
    </div>
  );
};
