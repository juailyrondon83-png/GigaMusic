import React, { useEffect, useState } from 'react';
import { Clock, Loader2, Play, Search, ShieldCheck, X } from 'lucide-react';
import {
  SEARCH_SUGGESTIONS,
  searchOfficialMusic,
  type SearchResponse,
} from '../search/searchAdapter';
import { GlassSurface } from '../glass/GlassSurface';
import { ProceduralCover } from '../components/ProceduralCover';
import { TrackRow } from '../components/TrackRow';
import type { OfflineState, SearchFilter, Track } from '../types/music';

interface SearchViewProps {
  currentTrack: Track | null;
  isPlaying: boolean;
  savedIds: Set<string>;
  offlineMap: Record<string, OfflineState>;
  offlineFallbackTracks: Track[];
  isOnline: boolean;
  onPlayTrack: (track: Track, contextList?: Track[]) => void;
  onQueueTrack: (track: Track) => void;
  onToggleSave: (track: Track) => void;
  onDownload: (track: Track) => void;
}

const FILTER_TABS: Array<{ id: SearchFilter; label: string }> = [
  { id: 'all', label: 'Todo' },
  { id: 'full', label: 'Completas' },
  { id: 'songs', label: 'Canciones' },
  { id: 'albums', label: 'Álbumes' },
  { id: 'artists', label: 'Artistas' },
  { id: 'official', label: 'Oficial' },
];

const HISTORY_KEY = 'auraglass-search-history-v2';

/** Real official music search powered by server proxy (iTunes / Apple Music + Deezer) */
export const SearchView: React.FC<SearchViewProps> = ({
  currentTrack,
  isPlaying,
  savedIds,
  offlineMap,
  offlineFallbackTracks,
  isOnline,
  onPlayTrack,
  onQueueTrack,
  onToggleSave,
  onDownload,
}) => {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<SearchFilter>('all');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<SearchResponse>({
    tracks: [],
    albums: [],
    artists: [],
    sourceLabel: 'Apple Music / iTunes + Deezer',
  });
  const [history, setHistory] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(HISTORY_KEY);
      return raw ? (JSON.parse(raw) as string[]).slice(0, 6) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const res = await searchOfficialMusic(
          query,
          filter,
          offlineFallbackTracks,
          controller.signal
        );
        if (!controller.signal.aborted) {
          setResults(res);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }, 240);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query, filter, offlineFallbackTracks]);

  const commitHistory = (term: string) => {
    const clean = term.trim();
    if (!clean) return;
    setHistory((prev) => {
      const next = [clean, ...prev.filter((i) => i.toLowerCase() !== clean.toLowerCase())].slice(0, 6);
      try {
        localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
      } catch {
        // Ignore
      }
      return next;
    });
  };

  const hasAnyResults =
    results.tracks.length > 0 || results.albums.length > 0 || results.artists.length > 0;

  return (
    <div className="space-y-6 pb-8">
      <div>
        <h1 className="font-display text-3xl font-semibold tracking-tight text-white">
          Buscar música real
        </h1>
        <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-300/80">
          <ShieldCheck className="h-3.5 w-3.5 text-cyan-300" />
          <span>
            Priorizando lanzamientos oficiales · Fuente: {results.sourceLabel}
            {!isOnline ? ' (Modo sin conexión)' : ''}
          </span>
        </p>
      </div>

      {/* Liquid Glass Search Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          commitHistory(query);
        }}
        className="liquid-glass-pill flex items-center gap-3 rounded-full px-5 py-1.5"
      >
        <Search className="h-5 w-5 shrink-0 text-white/80" />
        <label htmlFor="music-search-input" className="sr-only">
          Buscar canciones, álbumes o artistas oficiales
        </label>
        <input
          id="music-search-input"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Busca cualquier canción o artista (ej. Bad Bunny, Daft Punk...)"
          className="min-h-[44px] flex-1 bg-transparent text-sm text-white placeholder-slate-300/70 focus:outline-none [&::-webkit-search-cancel-button]:hidden [&::-webkit-search-decoration]:hidden"
        />
        {loading && <Loader2 className="h-4 w-4 animate-spin text-cyan-300" />}
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            aria-label="Limpiar búsqueda"
            className="flex h-8 w-8 items-center justify-center rounded-full text-slate-200 hover:bg-white/15 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </form>

      {/* Filter Segmented Tabs */}
      <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-1">
        {FILTER_TABS.map((tab) => {
          const active = filter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              aria-pressed={active}
              className={`min-h-[38px] shrink-0 whitespace-nowrap rounded-full px-4 text-xs font-medium transition ${
                active
                  ? 'bg-white text-slate-950 shadow'
                  : 'liquid-glass-subtle text-slate-200 hover:bg-white/16 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* History & Suggestions when input is empty */}
      {!query.trim() && (
        <div className="space-y-4">
          {history.length > 0 && (
            <div>
              <div className="mb-2 flex items-center justify-between">
                <p className="flex items-center gap-1.5 text-xs font-medium text-slate-200">
                  <Clock className="h-3.5 w-3.5" />
                  <span>Búsquedas recientes</span>
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setHistory([]);
                    try {
                      localStorage.removeItem(HISTORY_KEY);
                    } catch {
                      // Ignore
                    }
                  }}
                  className="text-xs text-slate-300/75 hover:text-white"
                >
                  Borrar
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {history.map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => setQuery(term)}
                    className="liquid-glass-subtle min-h-[36px] rounded-full px-3.5 text-xs text-slate-100 transition hover:bg-white/18"
                  >
                    {term}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <p className="mb-2 text-xs font-medium text-slate-200">Artistas sugeridos</p>
            <div className="flex flex-wrap gap-2">
              {SEARCH_SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => {
                    setQuery(s);
                    commitHistory(s);
                  }}
                  className="liquid-glass-subtle min-h-[36px] rounded-full px-3.5 text-xs text-slate-100 transition hover:bg-white/18"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Results */}
      {!hasAnyResults && !loading ? (
        <GlassSurface className="rounded-3xl p-10 text-center">
          <p className="relative z-10 font-display text-lg font-medium text-white">
            {query.trim() ? `Sin coincidencias para "${query}"` : 'Busca tu música favorita'}
          </p>
          <p className="relative z-10 mt-1.5 text-sm text-slate-300/80">
            Prueba con el nombre oficial del artista o canción.
          </p>
        </GlassSurface>
      ) : (
        <div className="space-y-6">
          {results.albums.length > 0 && (
            <section>
              <h2 className="font-display mb-3 text-lg font-semibold text-white">Álbumes</h2>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                {results.albums.map((album) => {
                  const albumTracks = results.tracks.filter((t) => album.trackIds.includes(t.id));
                  return (
                    <button
                      key={album.id}
                      type="button"
                      onClick={() => {
                        if (albumTracks.length > 0) {
                          onPlayTrack(albumTracks[0], albumTracks);
                        } else {
                          setQuery(`${album.title} ${album.artist}`);
                        }
                      }}
                      className="liquid-glass-subtle group rounded-2xl p-2.5 text-left transition hover:bg-white/14"
                    >
                      <div className="relative overflow-hidden rounded-xl">
                        <ProceduralCover
                          title={album.title}
                          artist={album.artist}
                          coverUrl={album.coverUrl}
                          size="md"
                          className="aspect-square w-full"
                        />
                        <span
                          aria-hidden="true"
                          className="absolute right-2 bottom-2 flex h-9 w-9 items-center justify-center rounded-full bg-white text-slate-950 opacity-0 transition group-hover:opacity-100"
                        >
                          <Play className="ml-0.5 h-4 w-4" />
                        </span>
                      </div>
                      <p className="mt-2 truncate text-sm font-medium text-white">{album.title}</p>
                      <p className="truncate text-xs text-slate-300/75">
                        {album.artist} · {album.year}
                      </p>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {results.artists.length > 0 && (
            <section>
              <h2 className="font-display mb-3 text-lg font-semibold text-white">Artistas</h2>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {results.artists.map((artist) => (
                  <button
                    key={artist.id}
                    type="button"
                    onClick={() => {
                      setQuery(artist.name);
                      commitHistory(artist.name);
                    }}
                    className="liquid-glass-subtle flex items-center gap-3 rounded-2xl p-3 text-left transition hover:bg-white/14"
                  >
                    <ProceduralCover
                      title={artist.name}
                      artist={artist.genre}
                      coverUrl={artist.coverUrl}
                      size="sm"
                      showMonogram={!artist.coverUrl}
                      className="h-12 w-12 shrink-0 rounded-full"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-white">{artist.name}</p>
                      <p className="truncate text-xs text-slate-300/75">
                        {artist.genre} · Oficial
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          )}

          {results.tracks.length > 0 && (
            <section>
              <h2 className="font-display mb-3 text-lg font-semibold text-white">
                Canciones ({results.tracks.length})
              </h2>
              <div className="space-y-2">
                {results.tracks.map((track) => (
                  <TrackRow
                    key={track.id}
                    track={track}
                    isActive={currentTrack?.id === track.id}
                    isPlaying={isPlaying}
                    isSaved={savedIds.has(track.id)}
                    offline={offlineMap[track.id] ?? { status: 'cloud', progress: 0 }}
                    onPlay={(t) => {
                      if (query.trim()) commitHistory(query);
                      onPlayTrack(t, results.tracks);
                    }}
                    onQueue={onQueueTrack}
                    onToggleSave={onToggleSave}
                    onDownload={onDownload}
                  />
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
};
