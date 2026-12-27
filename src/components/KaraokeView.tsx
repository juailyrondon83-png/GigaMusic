import React, { useEffect, useMemo, useRef } from 'react';
import { FileUp, Languages, Loader2, Maximize2, Minimize2, Minus, Plus, RotateCcw } from 'lucide-react';
import { getActiveLyricState, getWordFillProgress, parseLrc } from '../karaoke/lrcParser';
import type { AudioPalette, KaraokeFontSize, Track } from '../types/music';

interface KaraokeViewProps {
  track: Track;
  currentTimeSec: number;
  palette: AudioPalette;
  fontSize: KaraokeFontSize;
  offsetMs: number;
  showTranslations: boolean;
  isFullscreen: boolean;
  lyricsLoading?: boolean;
  onSeek: (timeSec: number) => void;
  onChangeFontSize: (size: KaraokeFontSize) => void;
  onChangeOffset: (offsetMs: number) => void;
  onToggleTranslations: () => void;
  onToggleFullscreen: () => void;
  onBackToCover: () => void;
  onImportLrc?: (lrcContent: string) => void;
}

const FONT_CLASS: Record<KaraokeFontSize, string> = {
  sm: 'text-lg sm:text-xl leading-snug',
  md: 'text-2xl sm:text-3xl leading-snug',
  lg: 'text-3xl sm:text-4xl leading-tight',
};

/** Synchronized Karaoke powered by real LRCLIB LRC lyrics (plus custom .lrc upload & plain lyrics fallback) */
export const KaraokeView: React.FC<KaraokeViewProps> = ({
  track,
  currentTimeSec,
  palette,
  fontSize,
  offsetMs,
  showTranslations,
  isFullscreen,
  lyricsLoading = false,
  onSeek,
  onChangeFontSize,
  onChangeOffset,
  onToggleTranslations,
  onToggleFullscreen,
  onBackToCover,
  onImportLrc,
}) => {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const lineRefs = useRef<Record<number, HTMLButtonElement | null>>({});
  const fileInputRef = useRef<HTMLInputElement>(null);

  const lines = useMemo(
    () => parseLrc(track.lrc, track.durationSec, track.translationLrc),
    [track.lrc, track.durationSec, track.translationLrc]
  );

  const hasTranslations = useMemo(() => lines.some((l) => Boolean(l.translation)), [lines]);
  const { activeIndex, adjustedTimeSec } = getActiveLyricState(lines, currentTimeSec, offsetMs);

  useEffect(() => {
    const container = scrollContainerRef.current;
    const activeEl = lineRefs.current[activeIndex];
    if (!container || !activeEl || activeIndex < 0) return;

    const targetTop =
      activeEl.offsetTop - container.clientHeight / 2 + activeEl.clientHeight / 2;
    container.scrollTo({
      top: Math.max(0, targetTop),
      behavior: 'smooth',
    });
  }, [activeIndex]);

  const offsetLabel = `${offsetMs >= 0 ? '+' : ''}${(offsetMs / 1000).toFixed(1)}s`;

  const wrapperClass = isFullscreen
    ? 'fixed inset-0 z-50 flex flex-col p-5 sm:p-8 backdrop-blur-3xl'
    : 'flex flex-col';

  const handleLrcFile: React.ChangeEventHandler<HTMLInputElement> = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !onImportLrc) return;
    const text = await file.text();
    onImportLrc(text);
    e.target.value = '';
  };

  return (
    <div
      className={wrapperClass}
      style={
        isFullscreen
          ? {
              background: `radial-gradient(circle at 28% 18%, ${palette.primary}55 0%, #05060b 62%), radial-gradient(circle at 75% 85%, ${palette.secondary}45 0%, #05060b 68%)`,
            }
          : undefined
      }
    >
      <input
        ref={fileInputRef}
        type="file"
        accept=".lrc,.txt"
        onChange={handleLrcFile}
        className="hidden"
      />

      {/* Compact single-row Liquid Glass toolbar */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-0.5 rounded-full bg-white/10 p-0.5">
          {(['sm', 'md', 'lg'] as KaraokeFontSize[]).map((size) => (
            <button
              key={size}
              type="button"
              onClick={() => onChangeFontSize(size)}
              aria-label={`Tamaño de letra ${size === 'sm' ? 'pequeño' : size === 'md' ? 'medio' : 'grande'}`}
              className={`min-h-[30px] min-w-[30px] rounded-full px-2 text-[11px] font-medium transition ${
                fontSize === size
                  ? 'bg-white/28 text-white'
                  : 'text-slate-200/80 hover:text-white'
              }`}
            >
              {size === 'sm' ? 'A-' : size === 'md' ? 'A' : 'A+'}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-0.5 rounded-full bg-white/10 px-1.5 py-0.5">
          <button
            type="button"
            onClick={() => onChangeOffset(Math.max(-500, offsetMs - 100))}
            aria-label="Atrasar sincronización 0.1 segundos"
            className="flex h-7 w-7 items-center justify-center rounded-full text-slate-100 transition hover:bg-white/15"
          >
            <Minus className="h-3 w-3" />
          </button>
          <span className="font-mono-num min-w-[42px] text-center text-[11px] text-white">
            {offsetLabel}
          </span>
          <button
            type="button"
            onClick={() => onChangeOffset(Math.min(500, offsetMs + 100))}
            aria-label="Adelantar sincronización 0.1 segundos"
            className="flex h-7 w-7 items-center justify-center rounded-full text-slate-100 transition hover:bg-white/15"
          >
            <Plus className="h-3 w-3" />
          </button>
          {offsetMs !== 0 && (
            <button
              type="button"
              onClick={() => onChangeOffset(0)}
              aria-label="Restablecer sincronización"
              className="flex h-7 w-7 items-center justify-center rounded-full text-slate-200 transition hover:bg-white/15 hover:text-white"
            >
              <RotateCcw className="h-3 w-3" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1">
          {onImportLrc && (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              aria-label="Cargar archivo de letra LRC"
              title="Cargar .lrc"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-slate-100 transition hover:bg-white/20"
            >
              <FileUp className="h-3.5 w-3.5" />
            </button>
          )}
          {hasTranslations && (
            <button
              type="button"
              onClick={onToggleTranslations}
              aria-pressed={showTranslations}
              aria-label="Mostrar u ocultar traducción de letra"
              title="Traducción"
              className={`flex h-8 w-8 items-center justify-center rounded-full transition ${
                showTranslations
                  ? 'bg-white/28 text-white'
                  : 'bg-white/10 text-slate-200 hover:text-white'
              }`}
            >
              <Languages className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onToggleFullscreen}
            aria-label={isFullscreen ? 'Salir de pantalla completa karaoke' : 'Karaoke pantalla completa'}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-slate-100 transition hover:bg-white/20"
          >
            {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={onBackToCover}
            className="min-h-[32px] whitespace-nowrap rounded-full bg-white/16 px-3 text-[11px] font-medium text-white transition hover:bg-white/26"
          >
            Portada
          </button>
        </div>
      </div>

      {/* Synchronized lyrics scroll viewport */}
      <div
        ref={scrollContainerRef}
        className={`no-scrollbar relative overflow-y-auto px-2 py-10 ${
          isFullscreen ? 'mx-auto w-full max-w-3xl flex-1' : 'h-[360px] sm:h-[400px]'
        }`}
        style={{
          maskImage:
            'linear-gradient(to bottom, transparent 0%, black 14%, black 86%, transparent 100%)',
          WebkitMaskImage:
            'linear-gradient(to bottom, transparent 0%, black 14%, black 86%, transparent 100%)',
        }}
      >
        {lyricsLoading ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
            <Loader2 className="h-6 w-6 animate-spin text-white/80" />
            <p className="text-sm text-slate-200/80">Buscando letra sincronizada oficial...</p>
          </div>
        ) : lines.length === 0 && track.plainLyrics ? (
          <div className="space-y-4 pb-16 pt-4">
            <p className="text-xs font-medium text-cyan-200/85">
              Letra oficial sin timestamps (desplazamiento manual)
            </p>
            {track.plainLyrics.split(/\r?\n/).map((line, i) => (
              <p
                key={i}
                className={`font-display font-medium text-white/85 ${
                  fontSize === 'lg' ? 'text-2xl' : fontSize === 'md' ? 'text-xl' : 'text-base'
                }`}
              >
                {line || '\u00A0'}
              </p>
            ))}
          </div>
        ) : lines.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <p className="font-display text-lg font-medium text-white">
              Letra sincronizada no encontrada
            </p>
            <p className="mt-2 max-w-sm text-sm text-slate-300/80">
              No hay archivo LRC público disponible para esta pista. Puedes cargar tu propio archivo `.lrc` con el botón superior.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-6 pb-28 pt-10">
            {lines.map((line, idx) => {
              const isActive = idx === activeIndex;
              const isPast = idx < activeIndex;
              return (
                <button
                  key={`${line.timeSec}-${idx}`}
                  ref={(el) => {
                    lineRefs.current[idx] = el;
                  }}
                  type="button"
                  onClick={() => onSeek(Math.max(0, line.timeSec - offsetMs / 1000))}
                  className={`group block w-full rounded-xl px-2 py-1 text-left transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${
                    isActive
                      ? 'scale-[1.02] opacity-100'
                      : isPast
                      ? 'opacity-42 hover:opacity-75'
                      : 'opacity-48 hover:opacity-80'
                  }`}
                >
                  <p className={`font-display font-semibold tracking-tight ${FONT_CLASS[fontSize]}`}>
                    {line.words.map((word, wIdx) => {
                      const fill = isPast
                        ? 1
                        : isActive
                        ? getWordFillProgress(word, adjustedTimeSec)
                        : 0;
                      const pct = Math.round(fill * 100);
                      return (
                        <span
                          key={`${word.timeSec}-${wIdx}`}
                          className="mr-[0.28em] inline-block bg-clip-text text-transparent transition-[filter] duration-100"
                          style={{
                            backgroundImage:
                              isActive || isPast
                                ? `linear-gradient(90deg, #ffffff 0%, ${palette.accent} ${pct}%, rgba(255,255,255,0.74) ${pct}%, rgba(255,255,255,0.74) 100%)`
                                : 'linear-gradient(90deg, rgba(255,255,255,0.45), rgba(255,255,255,0.45))',
                            filter:
                              isActive && fill > 0.02
                                ? `drop-shadow(0 0 12px ${palette.primary}aa)`
                                : 'none',
                          }}
                        >
                          {word.text}
                        </span>
                      );
                    })}
                  </p>
                  {showTranslations && line.translation && (
                    <p
                      className={`mt-1.5 text-sm transition-opacity ${
                        isActive ? 'text-white/90' : 'text-slate-300/65'
                      }`}
                    >
                      {line.translation}
                    </p>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
