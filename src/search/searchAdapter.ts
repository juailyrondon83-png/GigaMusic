import type { AlbumSummary, ArtistSummary, SearchFilter, Track } from '../types/music';
import { rankSearchTracks } from './searchRanker';

export interface SearchResponse {
  tracks: Track[];
  albums: AlbumSummary[];
  artists: ArtistSummary[];
  sourceLabel: string;
  rateLimited?: boolean;
  error?: string;
}

export interface LyricsResponse {
  syncedLyrics: string | null;
  plainLyrics: string | null;
  source: string | null;
}

export interface FeaturedGenreOption {
  id: string;
  label: string;
}

export const FEATURED_GENRES: FeaturedGenreOption[] = [
  { id: 'full', label: 'Completas HD' },
  { id: 'trending', label: 'Tendencias' },
  { id: 'urbano', label: 'Urbano Latino' },
  { id: 'pop', label: 'Pop Global' },
  { id: 'electronic', label: 'Electrónica' },
  { id: 'indie', label: 'Indie & Alt' },
  { id: 'rock', label: 'Rock' },
];

export const SEARCH_SUGGESTIONS = [
  'The Weeknd',
  'Bad Bunny',
  'Daft Punk',
  'Dua Lipa',
  'Karol G',
  'Tame Impala',
  'Billie Eilish',
  'Coldplay',
];

/** Fetch curated real official tracks for Home shelves */
export async function fetchFeaturedTracks(
  genre = 'trending',
  signal?: AbortSignal
): Promise<{ tracks: Track[]; sourceLabel: string }> {
  try {
    const res = await fetch(`/api/music/featured?genre=${encodeURIComponent(genre)}`, {
      signal,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as { tracks?: Track[]; sourceLabel?: string };
    return {
      tracks: data.tracks ?? [],
      sourceLabel: data.sourceLabel || 'Apple Music / iTunes + Deezer',
    };
  } catch {
    return { tracks: [], sourceLabel: 'Sin conexión' };
  }
}

/** Search real official music (Apple Music / iTunes + Deezer via Express proxy) */
export async function searchOfficialMusic(
  query: string,
  filter: SearchFilter,
  offlineFallbackTracks: Track[] = [],
  signal?: AbortSignal
): Promise<SearchResponse> {
  const trimmed = query.trim();

  // Offline fallback: search inside user's real downloaded/imported library
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    const tracks = rankSearchTracks(offlineFallbackTracks, trimmed, filter);
    return {
      tracks,
      albums: [],
      artists: [],
      sourceLabel: 'Biblioteca offline local',
    };
  }

  if (!trimmed) {
    const feat = await fetchFeaturedTracks('trending', signal);
    return {
      tracks: filter === 'albums' || filter === 'artists' ? [] : feat.tracks,
      albums: [],
      artists: [],
      sourceLabel: feat.sourceLabel,
    };
  }

  try {
    const res = await fetch(
      `/api/music/search?q=${encodeURIComponent(trimmed)}&filter=${encodeURIComponent(filter)}&limit=24`,
      { signal }
    );
    if (res.status === 429) {
      return {
        tracks: rankSearchTracks(offlineFallbackTracks, trimmed, filter),
        albums: [],
        artists: [],
        sourceLabel: 'Límite temporal · Usando biblioteca local',
        rateLimited: true,
      };
    }
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as SearchResponse;
    return {
      tracks: data.tracks ? rankSearchTracks(data.tracks, trimmed, filter) : [],
      albums: data.albums ?? [],
      artists: data.artists ?? [],
      sourceLabel: data.sourceLabel || 'Apple Music / iTunes + Deezer',
    };
  } catch (err) {
    if ((err as Error)?.name === 'AbortError') {
      return { tracks: [], albums: [], artists: [], sourceLabel: 'Cancelado' };
    }
    return {
      tracks: rankSearchTracks(offlineFallbackTracks, trimmed, filter),
      albums: [],
      artists: [],
      sourceLabel: 'Sin conexión · Usando biblioteca local',
      error: 'No se pudo conectar con el servidor de música.',
    };
  }
}

/** Fetch real synchronized LRC lyrics from LRCLIB via server proxy */
export async function fetchSyncedLyrics(
  title: string,
  artist: string,
  signal?: AbortSignal
): Promise<LyricsResponse> {
  if (!title.trim() || !artist.trim()) {
    return { syncedLyrics: null, plainLyrics: null, source: null };
  }
  try {
    const res = await fetch(
      `/api/music/lyrics?title=${encodeURIComponent(title)}&artist=${encodeURIComponent(artist)}`,
      { signal }
    );
    if (!res.ok) return { syncedLyrics: null, plainLyrics: null, source: null };
    return (await res.json()) as LyricsResponse;
  } catch {
    return { syncedLyrics: null, plainLyrics: null, source: null };
  }
}
