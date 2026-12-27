import React, { useRef, useState } from 'react';
import { HardDrive, ListPlus, Play, Plus, Share2, Trash2, Upload, X } from 'lucide-react';
import { computeStorageSummary, formatBytes } from '../offline/offlineUtils';
import { GlassSurface } from '../glass/GlassSurface';
import { ProceduralCover } from '../components/ProceduralCover';
import { TrackRow } from '../components/TrackRow';
import type { OfflineRecord, OfflineState, Playlist, Track } from '../types/music';

interface SavedViewProps {
  savedTracks: Track[];
  offlineRecords: OfflineRecord[];
  playlists: Playlist[];
  allTracks: Track[];
  currentTrack: Track | null;
  isPlaying: boolean;
  savedIds: Set<string>;
  offlineMap: Record<string, OfflineState>;
  isAuthenticated: boolean;
  onPlayTrack: (track: Track, list?: Track[]) => void;
  onPlayAlbum: (trackIds: string[]) => void;
  onQueueTrack: (track: Track) => void;
  onToggleSave: (track: Track) => void;
  onDownload: (track: Track) => void;
  onRemoveDownload: (trackId: string) => void;
  onClearAllDownloads: () => void;
  onCreatePlaylist: (name: string, description: string, initialTrackIds?: string[]) => void;
  onDeletePlaylist: (playlistId: string) => void;
  onAddTrackToPlaylist: (playlistId: string, trackId: string) => void;
  onRemoveTrackFromPlaylist: (playlistId: string, trackId: string) => void;
  onSharePlaylistHtml: (playlist: Playlist) => void;
  onImportFiles: (files: FileList | File[]) => void;
}

type SavedTab = 'saved' | 'offline' | 'playlists';

/** Saved library, real offline storage manager, and local MP3/M4A/WAV/FLAC file importer */
export const SavedView: React.FC<SavedViewProps> = ({
  savedTracks,
  offlineRecords,
  playlists,
  allTracks,
  currentTrack,
  isPlaying,
  savedIds,
  offlineMap,
  isAuthenticated,
  onPlayTrack,
  onPlayAlbum,
  onQueueTrack,
  onToggleSave,
  onDownload,
  onRemoveDownload,
  onClearAllDownloads,
  onCreatePlaylist,
  onDeletePlaylist,
  onAddTrackToPlaylist,
  onRemoveTrackFromPlaylist,
  onSharePlaylistHtml,
  onImportFiles,
}) => {
  const [tab, setTab] = useState<SavedTab>('offline');
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [selectedTrackIds, setSelectedTrackIds] = useState<string[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const storage = computeStorageSummary(
    offlineRecords.map((r) => r.bytes),
    250 * 1024 * 1024
  );

  const handleSubmitPlaylist: React.FormEventHandler = (e) => {
    e.preventDefault();
    const clean = newName.trim();
    if (!clean) return;
    onCreatePlaylist(clean, newDesc.trim());
    setNewName('');
    setNewDesc('');
    setCreating(false);
  };

  return (
    <div className="space-y-6 pb-8">
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*,.mp3,.m4a,.wav,.ogg,.flac,.aac"
        multiple
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            onImportFiles(e.target.files);
            e.target.value = '';
          }
        }}
        className="hidden"
      />

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-white">
            Guardados y sin conexión
          </h1>
          <p className="mt-1 text-xs text-slate-300/80">
            {isAuthenticated
              ? 'Sincronizado en la nube con Firebase · Audios reales en IndexedDB'
              : 'Importa tus MP3/M4A/WAV o descarga pistas oficiales para escuchar sin internet'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="liquid-glass-subtle flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-full px-4 text-xs font-medium text-white transition hover:bg-white/20"
          >
            <Upload className="h-4 w-4" />
            <span>Importar audio</span>
          </button>
          <button
            type="button"
            onClick={() => setCreating((v) => !v)}
            className="flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-full bg-white px-4 text-xs font-semibold text-slate-950 transition hover:bg-slate-100"
          >
            <Plus className="h-4 w-4" />
            <span>Nueva playlist</span>
          </button>
        </div>
      </div>

      {/* Create playlist inline glass panel */}
      {creating && (
        <GlassSurface className="rounded-3xl p-5">
          <form onSubmit={handleSubmitPlaylist} className="relative z-10 space-y-3">
            <h2 className="font-display text-base font-semibold text-white">Crear playlist</h2>
            <div>
              <label htmlFor="pl-name" className="mb-1 block text-xs text-slate-200">
                Nombre
              </label>
              <input
                id="pl-name"
                type="text"
                required
                maxLength={80}
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Ej. Favoritas para entrenar"
                className="min-h-[42px] w-full rounded-xl border border-white/18 bg-white/8 px-3.5 text-sm text-white placeholder-slate-300/60 focus:border-white/40 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="pl-desc" className="mb-1 block text-xs text-slate-200">
                Descripción (opcional)
              </label>
              <input
                id="pl-desc"
                type="text"
                maxLength={240}
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="Ritmo alto y bajos limpios"
                className="min-h-[42px] w-full rounded-xl border border-white/18 bg-white/8 px-3.5 text-sm text-white placeholder-slate-300/60 focus:border-white/40 focus:outline-none"
              />
            </div>
            {allTracks.length > 0 && (
              <div>
                <p className="mb-1.5 text-xs text-slate-200">
                  Añadir canciones ({selectedTrackIds.length} seleccionadas)
                </p>
                <div className="no-scrollbar max-h-40 space-y-1 overflow-y-auto rounded-xl border border-white/12 bg-black/20 p-2">
                  {allTracks.slice(0, 24).map((t) => {
                    const checked = selectedTrackIds.includes(t.id);
                    return (
                      <label
                        key={t.id}
                        className={`flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-xs transition ${
                          checked ? 'bg-white/14 text-white' : 'text-slate-300 hover:bg-white/8'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setSelectedTrackIds((prev) =>
                              prev.includes(t.id)
                                ? prev.filter((id) => id !== t.id)
                                : [...prev, t.id]
                            )
                          }
                          className="accent-cyan-400"
                        />
                        <span className="min-w-0 flex-1 truncate font-medium">{t.title}</span>
                        <span className="shrink-0 text-[11px] text-slate-400">{t.artist}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setCreating(false);
                  setSelectedTrackIds([]);
                }}
                className="min-h-[38px] rounded-full bg-white/10 px-4 text-xs text-slate-100 hover:bg-white/18"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!newName.trim()) return;
                  onCreatePlaylist(newName.trim(), newDesc.trim(), selectedTrackIds);
                  setNewName('');
                  setNewDesc('');
                  setSelectedTrackIds([]);
                  setCreating(false);
                  setTab('playlists');
                }}
                className="min-h-[38px] rounded-full bg-white px-5 text-xs font-semibold text-slate-950 hover:bg-slate-200"
              >
                Guardar playlist
              </button>
            </div>
          </form>
        </GlassSurface>
      )}

      {/* Storage Usage Bar */}
      <GlassSurface variant="subtle" className="rounded-2xl p-4">
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <HardDrive className="h-4 w-4 text-lime-300" />
            <div>
              <p className="text-sm font-medium text-white">
                Espacio offline usado: <span className="font-mono-num">{formatBytes(storage.totalBytes)}</span>
              </p>
              <p className="text-xs text-slate-300/75">
                {storage.count} {storage.count === 1 ? 'canción disponible' : 'canciones disponibles'} sin internet
              </p>
            </div>
          </div>

          {offlineRecords.length > 0 && (
            <button
              type="button"
              onClick={onClearAllDownloads}
              className="flex min-h-[36px] items-center gap-1.5 rounded-full border border-rose-400/30 bg-rose-500/15 px-3.5 text-xs font-medium text-rose-100 transition hover:bg-rose-500/25"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Borrar todas</span>
            </button>
          )}
        </div>
        <div className="relative z-10 mt-3 h-1.5 w-full overflow-hidden rounded-full bg-white/12">
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{
              width: `${Math.max(storage.count > 0 ? 4 : 0, storage.percentUsed)}%`,
              background: 'linear-gradient(90deg, var(--aura-primary), #a3ff12)',
            }}
          />
        </div>
      </GlassSurface>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1.5">
        {(
          [
            { id: 'saved', label: `Guardadas (${savedTracks.length})` },
            { id: 'offline', label: `Descargadas (Offline) (${offlineRecords.length})` },
            { id: 'playlists', label: `Playlists (${playlists.length})` },
          ] as Array<{ id: SavedTab; label: string }>
        ).map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              aria-pressed={active}
              className={`min-h-[38px] whitespace-nowrap rounded-full px-4 text-xs font-medium transition ${
                active
                  ? 'bg-white text-slate-950 shadow'
                  : 'liquid-glass-subtle text-slate-200 hover:bg-white/16 hover:text-white'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      {tab === 'saved' && (
        savedTracks.length === 0 ? (
          <GlassSurface className="rounded-3xl p-10 text-center">
            <p className="relative z-10 font-display text-lg font-medium text-white">
              Aún no tienes canciones guardadas
            </p>
            <p className="relative z-10 mt-1.5 text-sm text-slate-300/80">
              Guarda cualquier canción real desde Inicio o Buscar.
            </p>
          </GlassSurface>
        ) : (
          <div className="space-y-2">
            {savedTracks.map((track) => (
              <TrackRow
                key={track.id}
                track={track}
                isActive={currentTrack?.id === track.id}
                isPlaying={isPlaying}
                isSaved={savedIds.has(track.id)}
                offline={offlineMap[track.id] ?? { status: 'cloud', progress: 0 }}
                onPlay={(t) => onPlayTrack(t, savedTracks)}
                onQueue={onQueueTrack}
                onToggleSave={onToggleSave}
                onDownload={onDownload}
                onRemoveDownload={onRemoveDownload}
                showRemoveDownload
              />
            ))}
          </div>
        )
      )}

      {tab === 'offline' && (
        offlineRecords.length === 0 ? (
          <GlassSurface className="rounded-3xl p-10 text-center">
            <p className="relative z-10 font-display text-lg font-medium text-white">
              Importa tus archivos o descarga música oficial
            </p>
            <p className="relative z-10 mt-1.5 max-w-md mx-auto text-sm text-slate-300/80">
              Sube archivos MP3, M4A, WAV o FLAC para reproducir canciones completas 100% sin conexión con Karaoke LRC y ecualizador.
            </p>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="relative z-10 mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-full bg-white px-6 text-sm font-semibold text-slate-950 hover:bg-slate-100"
            >
              <Upload className="h-4 w-4" />
              <span>Seleccionar audios</span>
            </button>
          </GlassSurface>
        ) : (
          <div className="space-y-2">
            {offlineRecords.map((rec) => (
              <TrackRow
                key={rec.trackId}
                track={rec.track}
                isActive={currentTrack?.id === rec.track.id}
                isPlaying={isPlaying}
                isSaved={savedIds.has(rec.track.id)}
                offline={{ status: 'offline', progress: 100, bytes: rec.bytes }}
                onPlay={(t) => onPlayTrack(t, offlineRecords.map((r) => r.track))}
                onQueue={onQueueTrack}
                onToggleSave={onToggleSave}
                onDownload={onDownload}
                onRemoveDownload={onRemoveDownload}
                showRemoveDownload
              />
            ))}
          </div>
        )
      )}

      {tab === 'playlists' && (
        playlists.length === 0 ? (
          <GlassSurface className="rounded-3xl p-10 text-center">
            <p className="relative z-10 font-display text-lg font-medium text-white">
              Crea tu primera playlist
            </p>
            <p className="relative z-10 mt-1.5 text-sm text-slate-300/80">
              Organiza tus pistas favoritas y sincronízalas con tu cuenta de Firebase.
            </p>
          </GlassSurface>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {playlists.map((pl) => (
              <GlassSurface key={pl.id} className="rounded-3xl p-5">
                <div className="relative z-10 flex items-center gap-3.5">
                  <ProceduralCover
                    title={pl.name}
                    artist={pl.description || 'Playlist'}
                    size="sm"
                    showMonogram
                    className="h-14 w-14 shrink-0 rounded-2xl"
                  />
                  <div className="min-w-0 flex-1">
                    <h3 className="font-display truncate text-lg font-semibold text-white">
                      {pl.name}
                    </h3>
                    <p className="truncate text-xs text-slate-300/75">
                      {pl.description || 'Colección personalizada'} · {pl.trackIds.length} pistas
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeletePlaylist(pl.id)}
                    aria-label={`Eliminar playlist ${pl.name}`}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-rose-300/80 transition hover:bg-rose-500/20 hover:text-rose-200"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <div className="relative z-10 mt-4 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={pl.trackIds.length === 0}
                    onClick={() => onPlayAlbum(pl.trackIds)}
                    className="flex min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-full bg-white px-4 text-xs font-semibold text-slate-950 transition hover:bg-slate-100 disabled:opacity-40"
                  >
                    <Play className="ml-0.5 h-3 w-3" />
                    <span>Reproducir</span>
                  </button>
                  {currentTrack && (
                    <button
                      type="button"
                      onClick={() => onAddTrackToPlaylist(pl.id, currentTrack.id)}
                      className="flex min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-full bg-white/14 px-3.5 text-xs text-white transition hover:bg-white/24"
                    >
                      <ListPlus className="h-3.5 w-3.5" />
                      <span>Añadir actual</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onSharePlaylistHtml(pl)}
                    className="flex min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-full border border-cyan-300/35 bg-cyan-400/15 px-3.5 text-xs font-medium text-cyan-200 transition hover:bg-cyan-400/25"
                  >
                    <Share2 className="h-3.5 w-3.5" />
                    <span>Compartir HTML</span>
                  </button>
                </div>
                {pl.trackIds.length > 0 && (
                  <div className="no-scrollbar relative z-10 mt-4 max-h-48 space-y-1 overflow-y-auto border-t border-white/12 pt-3">
                    {pl.trackIds.map((tid) => {
                      const t = allTracks.find((x) => x.id === tid);
                      if (!t) return null;
                      return (
                        <div
                          key={tid}
                          className="flex items-center justify-between gap-2 rounded-lg px-2 py-1 text-xs text-slate-200 hover:bg-white/10"
                        >
                          <button
                            type="button"
                            onClick={() => onPlayTrack(t)}
                            className="flex min-w-0 flex-1 items-center gap-2 text-left hover:text-white"
                          >
                            <span className="truncate font-medium">{t.title}</span>
                            <span className="shrink-0 text-slate-400">· {t.artist}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onRemoveTrackFromPlaylist(pl.id, tid)}
                            aria-label={`Quitar ${t.title} de ${pl.name}`}
                            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-slate-400 hover:bg-rose-500/20 hover:text-rose-200"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </GlassSurface>
            ))}
          </div>
        )
      )}
    </div>
  );
};
