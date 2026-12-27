import React, { useMemo } from 'react';
import { Disc3, Pause, Play, RefreshCw, Upload } from 'lucide-react';
import { FEATURED_GENRES } from '../search/searchAdapter';
import { GlassSurface } from '../glass/GlassSurface';
import { ProceduralCover } from '../components/ProceduralCover';
import { TrackRow } from '../components/TrackRow';
import type { OfflineState, Track } from '../types/music';

interface HomeViewProps {
  featuredTracks: Track[];
  featuredGenre: string;
  featuredLoading: boolean;
  sourceLabel: string;
  currentTrack: Track | null;
  isPlaying: boolean;
  savedIds: Set<string>;
  offlineMap: Record<string, OfflineState>;
  recentIds: string[];
  allTracks: Track[];
  onChangeGenre: (genre: string) => void;
  onRetryFeatured: () => void;
  onPlayTrack: (track: Track) => void;
  onPlayQueueFromTrack: (track: Track, list: Track[]) => void;
  onQueueTrack: (track: Track) => void;
  onToggleSave: (track: Track) => void;
  onDownload: (track: Track) => void;
  onOpenSearch: () => void;
  onOpenImport: () => void;
}

/** Home view powered by live real official music (iTunes / Deezer proxy) + Liquid Glass refraction */
export const HomeView: React.FC<HomeViewProps> = ({
  featuredTracks,
  featuredGenre,
  featuredLoading,
  sourceLabel,
  currentTrack,
  isPlaying,
  savedIds,
  offlineMap,
  recentIds,
  allTracks,
  onChangeGenre,
  onRetryFeatured,
  onPlayTrack,
  onPlayQueueFromTrack,
  onQueueTrack,
  onToggleSave,
  onDownload,
  onOpenSearch,
  onOpenImport,
}) => {
  const heroTrack = currentTrack || featuredTracks[0] || null;

  const albums = useMemo(() => {
    const map = new Map<string, { id: string; title: string; artist: string; year: number; coverUrl?: string; leadTrack: Track; tracks: Track[] }>();
    for (const t of featuredTracks) {
      const key = t.album.trim().toLowerCase();
      if (!key || key === 'canción completa · audius' || key === 'archivo local') continue;
      const existing = map.get(key);
      if (existing) {
        existing.tracks.push(t);
      } else {
        map.set(key, {
          id: key,
          title: t.album,
          artist: t.artist,
          year: t.year,
          coverUrl: t.coverUrl,
          leadTrack: t,
          tracks: [t],
        });
      }
    }
    return Array.from(map.values()).slice(0, 8);
  }, [featuredTracks]);

  const recentTracks = recentIds
    .map((id) => allTracks.find((t) => t.id === id))
    .filter((t): t is Track => Boolean(t))
    .slice(0, 4);

  return (
    <div className="space-y-8 pb-8">
      {/* Featured Liquid Glass Hero */}
      {heroTrack ? (
        <GlassSurface
          className="rounded-[32px] p-6 sm:p-8"
          style={{
            background:
              'linear-gradient(135deg, color-mix(in srgb, var(--aura-primary) 28%, rgba(255,255,255,0.13)) 0%, rgba(16,20,36,0.46) 55%, color-mix(in srgb, var(--aura-secondary) 26%, rgba(255,255,255,0.08)) 100%)',
          }}
        >
          <div aria-hidden="true" className="giga-sheen-sweep" />
          <div className="relative z-10 grid items-center gap-6 md:grid-cols-[1.2fr_0.8fr]">
            <div>
              <p className="text-xs font-medium tracking-wide text-white/75">
                {heroTrack.genre} · {heroTrack.year} · {heroTrack.isLocalFile ? 'Archivo local' : 'Audio oficial'}
              </p>
              <h1 className="font-display mt-2 line-clamp-2 text-2xl leading-[1.12] font-semibold tracking-tight text-white sm:text-4xl lg:text-[42px]">
                {heroTrack.title}
              </h1>
              <p className="mt-2 text-base text-white/85">
                {heroTrack.artist} · {heroTrack.album}
              </p>
              <p className="mt-3 max-w-lg text-sm leading-relaxed text-slate-200/80">
                Catálogo oficial en vivo con ecualizador de 5 bandas, karaoke sincronizado y soporte para tus audios sin conexión.
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => onPlayTrack(heroTrack)}
                  className="flex min-h-[46px] items-center gap-2 whitespace-nowrap rounded-full bg-white px-6 text-sm font-semibold text-slate-950 shadow-[0_10px_30px_rgba(255,255,255,0.2)] transition hover:bg-slate-100 active:scale-[0.98]"
                >
                  {isPlaying && currentTrack?.id === heroTrack.id ? (
                    <>
                      <Pause className="h-4 w-4" />
                      <span>Pausar</span>
                    </>
                  ) : (
                    <>
                      <Play className="ml-0.5 h-4 w-4" />
                      <span>Reproducir</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={onOpenSearch}
                  className="liquid-glass-subtle flex min-h-[46px] items-center gap-2 whitespace-nowrap rounded-full px-5 text-sm font-medium text-white transition hover:bg-white/20"
                >
                  <Disc3 className="h-4 w-4" />
                  <span>Buscar música</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenImport}
                  className="liquid-glass-subtle flex min-h-[46px] items-center gap-2 whitespace-nowrap rounded-full px-5 text-sm font-medium text-white transition hover:bg-white/20"
                >
                  <Upload className="h-4 w-4" />
                  <span>Importar MP3</span>
                </button>
              </div>
            </div>

            <div className="relative mx-auto w-full max-w-[260px] md:ml-auto md:max-w-[280px]">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -inset-4 rounded-[36px] opacity-55 blur-2xl transition-colors duration-700"
                style={{ backgroundColor: 'var(--aura-primary)' }}
              />
              <ProceduralCover
                title={heroTrack.title}
                artist={heroTrack.artist}
                coverUrl={heroTrack.coverUrl}
                size="lg"
                showMonogram={!heroTrack.coverUrl}
                className="relative aspect-square w-full rounded-[28px] shadow-[0_32px_68px_-14px_rgba(0,0,0,0.78)] ring-1 ring-white/35"
              />
            </div>
          </div>
        </GlassSurface>
      ) : (
        <GlassSurface className="rounded-[32px] p-8">
          <div className="relative z-10 flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="font-display text-3xl font-semibold text-white">Giga Music</h1>
              <p className="mt-2 max-w-lg text-sm text-slate-200/80">
                {featuredLoading
                  ? 'Conectando con el catálogo oficial de música...'
                  : 'No se pudo cargar el catálogo remoto. Puedes buscar de nuevo o importar tus propios archivos MP3, M4A, WAV o FLAC.'}
              </p>
            </div>
            <div className="flex gap-2">
              {!featuredLoading && (
                <button
                  type="button"
                  onClick={onRetryFeatured}
                  className="flex min-h-[44px] items-center gap-2 rounded-full bg-white px-5 text-sm font-semibold text-slate-950"
                >
                  <RefreshCw className="h-4 w-4" />
                  <span>Reintentar</span>
                </button>
              )}
              <button
                type="button"
                onClick={onOpenImport}
                className="liquid-glass-subtle flex min-h-[44px] items-center gap-2 rounded-full px-5 text-sm font-medium text-white"
              >
                <Upload className="h-4 w-4" />
                <span>Importar audio</span>
              </button>
            </div>
          </div>
        </GlassSurface>
      )}

      {/* Genre Shelf Filter */}
      <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1">
        {FEATURED_GENRES.map((g) => {
          const active = featuredGenre === g.id;
          return (
            <button
              key={g.id}
              type="button"
              onClick={() => onChangeGenre(g.id)}
              aria-pressed={active}
              className={`min-h-[40px] shrink-0 whitespace-nowrap rounded-full px-4 text-xs font-medium transition ${
                active
                  ? 'bg-white text-slate-950 shadow-[0_6px_22px_rgba(255,255,255,0.22)]'
                  : 'liquid-glass-subtle text-slate-100/85 hover:bg-white/18 hover:text-white'
              }`}
            >
              {g.label}
            </button>
          );
        })}
      </div>

      {/* Real Official Albums Carousel */}
      {albums.length > 0 && (
        <section aria-labelledby="albums-heading">
          <div className="mb-4 flex items-baseline justify-between gap-4">
            <h2 id="albums-heading" className="font-display text-xl font-semibold text-white">
              Álbumes oficiales
            </h2>
            <span className="text-xs text-slate-300/75">{sourceLabel}</span>
          </div>

          <div className="no-scrollbar -mx-1 flex gap-4 overflow-x-auto px-1 pb-2">
            {albums.map((album) => (
              <button
                key={album.id}
                type="button"
                onClick={() => onPlayQueueFromTrack(album.leadTrack, album.tracks)}
                className="group w-[178px] shrink-0 rounded-2xl text-left transition-transform duration-200 hover:-translate-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
              >
                <div className="liquid-glass-subtle relative overflow-hidden rounded-2xl p-1.5 transition-shadow duration-300 group-hover:border-white/30 group-hover:shadow-[0_18px_40px_-14px_var(--aura-glow)]">
                  <div className="relative overflow-hidden rounded-[14px]">
                    <ProceduralCover
                      title={album.title}
                      artist={album.artist}
                      coverUrl={album.coverUrl}
                      size="md"
                      className="aspect-square w-full"
                    />
                    <span
                      aria-hidden="true"
                      className="absolute right-2.5 bottom-2.5 flex h-10 w-10 items-center justify-center rounded-full bg-white text-slate-950 opacity-0 shadow-lg transition-all duration-200 group-hover:opacity-100"
                    >
                      <Play className="ml-0.5 h-4 w-4" />
                    </span>
                  </div>
                </div>
                <p className="mt-2.5 truncate px-0.5 text-sm font-medium text-white">
                  {album.title}
                </p>
                <p className="mt-0.5 truncate px-0.5 text-xs text-slate-300/75">
                  {album.artist} · {album.year}
                </p>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Recently Played */}
      {recentTracks.length > 0 && (
        <section aria-labelledby="recent-heading">
          <h2 id="recent-heading" className="font-display mb-4 text-xl font-semibold text-white">
            Escuchadas recientemente
          </h2>
          <div className="grid gap-2.5 md:grid-cols-2">
            {recentTracks.map((track) => (
              <TrackRow
                key={track.id}
                track={track}
                isActive={currentTrack?.id === track.id}
                isPlaying={isPlaying}
                isSaved={savedIds.has(track.id)}
                offline={offlineMap[track.id] ?? { status: 'cloud', progress: 0 }}
                onPlay={onPlayTrack}
                onQueue={onQueueTrack}
                onToggleSave={onToggleSave}
                onDownload={onDownload}
              />
            ))}
          </div>
        </section>
      )}

      {/* Real Featured Tracks List */}
      <section aria-labelledby="catalog-heading">
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 id="catalog-heading" className="font-display text-xl font-semibold text-white">
            {FEATURED_GENRES.find((g) => g.id === featuredGenre)?.label || 'Tendencias'} oficiales
          </h2>
          {featuredTracks.length > 0 && (
            <span className="font-mono-num text-xs text-slate-300/80">
              {featuredTracks.length} pistas
            </span>
          )}
        </div>

        {featuredLoading ? (
          <div className="grid gap-2.5 md:grid-cols-2">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="liquid-glass-subtle flex h-[74px] items-center gap-3 rounded-2xl px-3"
              >
                <div className="h-12 w-12 animate-pulse rounded-xl bg-white/12" />
                <div className="flex-1 space-y-2">
                  <div className="h-3.5 w-2/3 animate-pulse rounded bg-white/12" />
                  <div className="h-2.5 w-1/2 animate-pulse rounded bg-white/8" />
                </div>
              </div>
            ))}
          </div>
        ) : featuredTracks.length === 0 ? (
          <GlassSurface className="rounded-3xl p-8 text-center">
            <p className="relative z-10 font-display text-lg font-medium text-white">
              Sin resultados de red en este momento
            </p>
            <p className="relative z-10 mt-1.5 text-sm text-slate-300/80">
              Pulsa reintentar o importa tus propios archivos de audio para escuchar sin límites.
            </p>
          </GlassSurface>
        ) : (
          <div className="grid gap-2.5 md:grid-cols-2">
            {featuredTracks.map((track) => (
              <TrackRow
                key={track.id}
                track={track}
                isActive={currentTrack?.id === track.id}
                isPlaying={isPlaying}
                isSaved={savedIds.has(track.id)}
                offline={offlineMap[track.id] ?? { status: 'cloud', progress: 0 }}
                onPlay={(t) => onPlayQueueFromTrack(t, featuredTracks)}
                onQueue={onQueueTrack}
                onToggleSave={onToggleSave}
                onDownload={onDownload}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
