import React from 'react';
import {
  AlertCircle,
  Bookmark,
  Check,
  DownloadCloud,
  ListPlus,
  Loader2,
  Pause,
  Play,
  Trash2,
} from 'lucide-react';
import { formatBytes, formatTime } from '../offline/offlineUtils';
import type { OfflineState, Track } from '../types/music';
import { ProceduralCover } from './ProceduralCover';

interface TrackRowProps {
  track: Track;
  isActive: boolean;
  isPlaying: boolean;
  isSaved: boolean;
  offline: OfflineState;
  onPlay: (track: Track) => void;
  onQueue: (track: Track) => void;
  onToggleSave: (track: Track) => void;
  onDownload: (track: Track) => void;
  onRemoveDownload?: (trackId: string) => void;
  showRemoveDownload?: boolean;
}

/** Accessible track row with unboxed metadata, clear offline status, and full playback actions */
export const TrackRow: React.FC<TrackRowProps> = ({
  track,
  isActive,
  isPlaying,
  isSaved,
  offline,
  onPlay,
  onQueue,
  onToggleSave,
  onDownload,
  onRemoveDownload,
  showRemoveDownload = false,
}) => {
  return (
    <div
      className={`group flex items-center gap-3 rounded-2xl border px-3 py-2.5 transition-colors ${
        isActive
          ? 'border-white/22 bg-white/10'
          : 'border-white/6 bg-white/[0.025] hover:border-white/14 hover:bg-white/[0.06]'
      }`}
    >
      <button
        type="button"
        onClick={() => onPlay(track)}
        aria-label={isActive && isPlaying ? `Pausar ${track.title}` : `Reproducir ${track.title}`}
        className="relative flex min-w-0 flex-1 items-center gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50 rounded-xl"
      >
        <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl">
          <ProceduralCover
            title={track.title}
            artist={track.artist}
            coverUrl={track.coverUrl}
            size="sm"
            className="h-full w-full"
          />
          <span
            aria-hidden="true"
            className={`absolute inset-0 flex items-center justify-center bg-black/45 transition-opacity ${
              isActive ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
            }`}
          >
            {isActive && isPlaying ? (
              <Pause className="h-4 w-4 text-white" />
            ) : (
              <Play className="ml-0.5 h-4 w-4 text-white" />
            )}
          </span>
        </div>

        <div className="min-w-0 flex-1">
          <p className={`truncate text-sm font-medium ${isActive ? 'text-white' : 'text-slate-100'}`}>
            {track.title}
          </p>
          <p className="mt-0.5 truncate text-xs text-slate-400">
            <span>{track.artist}</span>
            <span aria-hidden="true" className="mx-1.5">·</span>
            <span>{track.album}</span>
            {track.isFullLength || track.isLocalFile ? (
              <>
                <span aria-hidden="true" className="mx-1.5">·</span>
                <span className="font-medium text-lime-300/95">Completa</span>
              </>
            ) : track.source === 'itunes' || track.source === 'official' ? (
              <>
                <span aria-hidden="true" className="mx-1.5">·</span>
                <span className="text-amber-300/85">Preview 30s</span>
              </>
            ) : null}
          </p>
          <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-400/90">
            <span className="font-mono-num">{formatTime(track.durationSec)}</span>
            <span aria-hidden="true">·</span>
            {offline.status === 'offline' ? (
              <span className="inline-flex items-center gap-1 text-lime-300">
                <Check className="h-3 w-3" />
                Disponible sin conexión{offline.bytes ? ` (${formatBytes(offline.bytes)})` : ''}
              </span>
            ) : offline.status === 'downloading' ? (
              <span className="inline-flex items-center gap-1 text-cyan-300">
                <Loader2 className="h-3 w-3 animate-spin" />
                Descargando {offline.progress}%
              </span>
            ) : offline.status === 'error' ? (
              <span className="inline-flex items-center gap-1 text-rose-300">
                <AlertCircle className="h-3 w-3" />
                Error · Reintentar
              </span>
            ) : (
              <span>En la nube</span>
            )}
          </p>
        </div>
      </button>

      <div className="flex shrink-0 items-center gap-0.5">
        <button
          type="button"
          onClick={() => onQueue(track)}
          aria-label={`Añadir ${track.title} a la cola`}
          className="flex h-9 w-9 items-center justify-center rounded-full text-slate-300 transition hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50"
        >
          <ListPlus className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={() => onToggleSave(track)}
          aria-label={isSaved ? `Quitar ${track.title} de guardados` : `Guardar ${track.title}`}
          aria-pressed={isSaved}
          className={`flex h-9 w-9 items-center justify-center rounded-full transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50 ${
            isSaved ? 'text-cyan-300' : 'text-slate-300 hover:text-white'
          }`}
        >
          <Bookmark className="h-4 w-4" fill={isSaved ? 'currentColor' : 'none'} />
        </button>

        {showRemoveDownload && offline.status === 'offline' && onRemoveDownload ? (
          <button
            type="button"
            onClick={() => onRemoveDownload(track.id)}
            aria-label={`Eliminar descarga offline de ${track.title}`}
            className="flex h-9 w-9 items-center justify-center rounded-full text-rose-300/90 transition hover:bg-rose-500/15 hover:text-rose-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300/60"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onDownload(track)}
            disabled={offline.status === 'downloading'}
            aria-label={
              offline.status === 'offline'
                ? `${track.title} ya descargada`
                : offline.status === 'error'
                ? `Reintentar descarga de ${track.title}`
                : `Descargar ${track.title} para escuchar sin conexión`
            }
            className={`flex h-9 w-9 items-center justify-center rounded-full transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50 ${
              offline.status === 'offline'
                ? 'text-lime-300'
                : offline.status === 'error'
                ? 'text-rose-300'
                : 'text-slate-300 hover:text-white'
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
        )}
      </div>
    </div>
  );
};
