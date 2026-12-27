import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';

const PORT = Number(process.env.PORT || 3000);
const isProd = process.env.NODE_ENV === 'production';

// Allowlisted remote audio hosts for safe CORS-free streaming & offline caching (prevents SSRF)
const ALLOWED_AUDIO_HOST_SUFFIXES = [
  '.apple.com',
  '.mzstatic.com',
  '.dzcdn.net',
  '.deezer.com',
  '.scdn.co',
];

function isAllowedAudioUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    const host = parsed.hostname.toLowerCase();
    return ALLOWED_AUDIO_HOST_SUFFIXES.some((suffix) => host === suffix.slice(1) || host.endsWith(suffix));
  } catch {
    return false;
  }
}

function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 120) || 'track';
}

interface NormalizedTrack {
  id: string;
  title: string;
  artist: string;
  album: string;
  year: number;
  genre: string;
  durationSec: number;
  source: 'itunes' | 'audius' | 'official';
  isOfficial: boolean;
  isFullLength: boolean;
  audiusId?: string;
  coverUrl?: string;
  previewUrl: string;
  officialNote: string;
}

interface AudiusTrack {
  id?: string;
  title?: string;
  duration?: number;
  genre?: string;
  is_streamable?: boolean;
  release_date?: string;
  user?: { name?: string; is_verified?: boolean };
  artwork?: { '1000x1000'?: string; '480x480'?: string; '150x150'?: string };
}

interface ItunesSong {
  trackId?: number;
  trackName?: string;
  artistName?: string;
  collectionName?: string;
  releaseDate?: string;
  primaryGenreName?: string;
  trackTimeMillis?: number;
  previewUrl?: string;
  artworkUrl100?: string;
  wrapperType?: string;
  kind?: string;
}

interface DeezerTrack {
  id?: number;
  title?: string;
  duration?: number;
  preview?: string;
  artist?: { name?: string };
  album?: { title?: string; cover_xl?: string; cover_big?: string; cover_medium?: string };
}

const NOISE_RE = /\b(cover|reupload|re-upload|nightcore|sped\s*up|slowed\s*\+?\s*reverb|8d\s*audio|karaoke\s*version|tribute|fan\s*made|chipmunk)\b/i;

function normalizeItunes(items: ItunesSong[]): NormalizedTrack[] {
  const seen = new Set<string>();
  const out: NormalizedTrack[] = [];

  for (const item of items) {
    if (!item.trackName || !item.artistName || !item.previewUrl) continue;
    const key = `${item.trackName.trim().toLowerCase()}::${item.artistName.trim().toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);

    const year = item.releaseDate ? Number(item.releaseDate.slice(0, 4)) || 2024 : 2024;
    const coverUrl = item.artworkUrl100
      ? item.artworkUrl100.replace('100x100bb', '600x600bb')
      : undefined;
    const isNoisy = NOISE_RE.test(item.trackName) || NOISE_RE.test(item.collectionName || '');

    out.push({
      id: sanitizeId(`it-${item.trackId ?? `${item.artistName}-${item.trackName}`}`),
      title: item.trackName,
      artist: item.artistName,
      album: item.collectionName || 'Sencillo oficial',
      year,
      genre: item.primaryGenreName || 'Pop',
      durationSec: item.trackTimeMillis ? Math.round(item.trackTimeMillis / 1000) : 30,
      source: 'itunes',
      isOfficial: !isNoisy,
      isFullLength: false,
      coverUrl,
      previewUrl: item.previewUrl,
      officialNote: isNoisy ? 'Versión alternativa · Preview 30s' : 'Preview 30s · Apple Music / iTunes',
    });
  }

  return out;
}

function normalizeDeezer(items: DeezerTrack[]): NormalizedTrack[] {
  const seen = new Set<string>();
  const out: NormalizedTrack[] = [];

  for (const item of items) {
    if (!item.title || !item.artist?.name || !item.preview) continue;
    const key = `${item.title.trim().toLowerCase()}::${item.artist.name.trim().toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);

    const isNoisy = NOISE_RE.test(item.title) || NOISE_RE.test(item.album?.title || '');

    out.push({
      id: sanitizeId(`dz-${item.id ?? `${item.artist.name}-${item.title}`}`),
      title: item.title,
      artist: item.artist.name,
      album: item.album?.title || 'Sencillo oficial',
      year: 2025,
      genre: 'Official',
      durationSec: item.duration ? Math.round(item.duration) : 30,
      source: 'official',
      isOfficial: !isNoisy,
      isFullLength: false,
      coverUrl: item.album?.cover_xl || item.album?.cover_big || item.album?.cover_medium,
      previewUrl: item.preview,
      officialNote: isNoisy ? 'Versión alternativa · Preview 30s' : 'Preview 30s · Deezer',
    });
  }

  return out;
}

function normalizeAudius(items: AudiusTrack[]): NormalizedTrack[] {
  const seen = new Set<string>();
  const out: NormalizedTrack[] = [];

  for (const item of items) {
    if (!item.id || !item.title || !item.user?.name) continue;
    if (item.is_streamable === false) continue;
    if (!/^[a-zA-Z0-9]{2,32}$/.test(item.id)) continue;
    if ((item.duration ?? 0) < 45) continue;
    if (/\b(type beat|free beat|instrumental beat|stems|acapella|karaoke version)\b/i.test(item.title)) continue;

    const key = `${item.title.trim().toLowerCase()}::${item.user.name.trim().toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);

    const year = item.release_date ? Number(item.release_date.slice(0, 4)) || 2025 : 2025;
    const coverUrl =
      item.artwork?.['480x480'] ||
      item.artwork?.['1000x1000'] ||
      item.artwork?.['150x150'];

    out.push({
      id: sanitizeId(`au-${item.id}`),
      title: item.title,
      artist: item.user.name,
      album: 'Canción completa · Audius',
      year,
      genre: item.genre || 'Music',
      durationSec: Math.round(item.duration || 180),
      source: 'audius',
      isOfficial: Boolean(item.user.is_verified),
      isFullLength: true,
      audiusId: item.id,
      coverUrl,
      previewUrl: `/api/music/audius-stream/${encodeURIComponent(item.id)}`,
      officialNote: 'Canción completa · Audio HD',
    });
  }

  return out;
}

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 4500): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'GigaMusic/1.0',
        Accept: 'application/json',
      },
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function searchOfficialTracks(query: string, limit = 18): Promise<{
  tracks: NormalizedTrack[];
  sourceLabel: string;
}> {
  const encoded = encodeURIComponent(query.trim());
  const safeLimit = Math.max(1, Math.min(30, limit));

  const [itunesJson, deezerJson, audiusJson] = await Promise.all([
    fetchJsonWithTimeout<{ results?: ItunesSong[] }>(
      `https://itunes.apple.com/search?term=${encoded}&entity=song&limit=${safeLimit}&country=US`
    ),
    fetchJsonWithTimeout<{ data?: DeezerTrack[] }>(
      `https://api.deezer.com/search?q=${encoded}&limit=${Math.min(10, safeLimit)}`
    ),
    fetchJsonWithTimeout<{ data?: AudiusTrack[] }>(
      `https://discoveryprovider.audius.co/v1/tracks/search?query=${encoded}&app_name=GigaMusic&limit=${Math.min(10, safeLimit)}`
    ),
  ]);

  const audiusTracks = normalizeAudius(audiusJson?.data ?? []);
  const itunesTracks = normalizeItunes(itunesJson?.results ?? []);
  const deezerTracks = normalizeDeezer(deezerJson?.data ?? []);

  const seen = new Set<string>();
  const combined: NormalizedTrack[] = [];

  for (const t of [...audiusTracks, ...itunesTracks, ...deezerTracks]) {
    const key = `${t.title.trim().toLowerCase()}::${t.artist.trim().toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    combined.push(t);
  }

  // Prefer full-length playable tracks & official releases
  combined.sort((a, b) => {
    const fullDiff = Number(b.isFullLength) - Number(a.isFullLength);
    if (fullDiff !== 0) return fullDiff;
    return Number(b.isOfficial) - Number(a.isOfficial);
  });

  const parts: string[] = [];
  if (audiusTracks.length > 0) parts.push('Audius (Completas)');
  if (itunesTracks.length > 0) parts.push('Apple Music');
  if (deezerTracks.length > 0) parts.push('Deezer');
  const sourceLabel = parts.length > 0 ? parts.join(' + ') : 'Sin resultados';

  return { tracks: combined.slice(0, safeLimit), sourceLabel };
}

const FEATURED_QUERIES: Record<string, string> = {
  trending: 'The Weeknd Blinding Lights Dua Lipa Billie Eilish',
  urbano: 'Bad Bunny Karol G Feid Rauw Alejandro',
  electronic: 'Daft Punk Fred again Disclosure Calvin Harris',
  indie: 'Tame Impala Arctic Monkeys Mac DeMarco Clairo',
  pop: 'Sabrina Carpenter Bruno Mars Olivia Rodrigo SZA',
  rock: 'Coldplay Imagine Dragons Linkin Park Muse',
};

// Simple in-memory response caches to keep UI blazing fast and avoid rate limits
const searchCache = new Map<string, { at: number; data: unknown }>();
const lyricsCache = new Map<string, { at: number; data: unknown }>();
const CACHE_TTL_MS = 1000 * 60 * 10;

async function startServer() {
  const app = express();
  app.disable('x-powered-by');

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, service: 'giga-music-proxy' });
  });

  // Search real official songs/albums/artists
  app.get('/api/music/search', async (req: Request, res: Response) => {
    const q = String(req.query.q || '').trim().slice(0, 120);
    const filter = String(req.query.filter || 'all');
    const limit = Number(req.query.limit || 20) || 20;

    if (!q) {
      res.json({ tracks: [], albums: [], artists: [], sourceLabel: 'Catálogo oficial' });
      return;
    }

    const cacheKey = `${q.toLowerCase()}::${filter}::${limit}`;
    const hit = searchCache.get(cacheKey);
    if (hit && Date.now() - hit.at < CACHE_TTL_MS) {
      res.json(hit.data);
      return;
    }

    const { tracks: rawTracks, sourceLabel } = await searchOfficialTracks(q, limit);
    const tracks =
      filter === 'full'
        ? rawTracks.filter((t) => t.isFullLength)
        : filter === 'official'
        ? rawTracks.filter((t) => t.isOfficial)
        : rawTracks;

    // Build albums & artists directly from official results
    const albumMap = new Map<
      string,
      {
        id: string;
        title: string;
        artist: string;
        year: number;
        genre: string;
        trackCount: number;
        coverUrl?: string;
        isOfficial: boolean;
        trackIds: string[];
      }
    >();
    const artistMap = new Map<
      string,
      {
        id: string;
        name: string;
        genre: string;
        trackCount: number;
        isOfficial: boolean;
        topTrackId: string;
        coverUrl?: string;
      }
    >();

    for (const t of tracks) {
      const aKey = t.album.trim().toLowerCase();
      if (aKey && aKey !== 'canción completa · audius' && aKey !== 'archivo local') {
        const existingAlbum = albumMap.get(aKey);
        if (existingAlbum) {
          existingAlbum.trackCount += 1;
          existingAlbum.trackIds.push(t.id);
        } else {
          albumMap.set(aKey, {
            id: sanitizeId(`alb-${t.album}-${t.artist}`),
            title: t.album,
            artist: t.artist,
            year: t.year,
            genre: t.genre,
            trackCount: 1,
            coverUrl: t.coverUrl,
            isOfficial: t.isOfficial,
            trackIds: [t.id],
          });
        }
      }

      const artKey = t.artist.toLowerCase();
      const existingArtist = artistMap.get(artKey);
      if (existingArtist) {
        existingArtist.trackCount += 1;
      } else {
        artistMap.set(artKey, {
          id: sanitizeId(`art-${t.artist}`),
          name: t.artist,
          genre: t.genre,
          trackCount: 1,
          isOfficial: t.isOfficial,
          topTrackId: t.id,
          coverUrl: t.coverUrl,
        });
      }
    }

    const payload = {
      tracks: filter === 'albums' || filter === 'artists' ? [] : tracks,
      albums: filter === 'songs' || filter === 'artists' ? [] : Array.from(albumMap.values()).slice(0, 8),
      artists: filter === 'songs' || filter === 'albums' ? [] : Array.from(artistMap.values()).slice(0, 6),
      sourceLabel,
    };

    if (tracks.length > 0) {
      searchCache.set(cacheKey, { at: Date.now(), data: payload });
    }
    res.json(payload);
  });

  // Curated real official shelves for Home
  app.get('/api/music/featured', async (req: Request, res: Response) => {
    const genreKey = String(req.query.genre || 'trending').toLowerCase();
    const query = FEATURED_QUERIES[genreKey] || FEATURED_QUERIES.trending;
    const cacheKey = `featured::${genreKey}`;
    const hit = searchCache.get(cacheKey);
    if (hit && Date.now() - hit.at < CACHE_TTL_MS) {
      res.json(hit.data);
      return;
    }

    // Special shelf: 100% full-length trending tracks from Audius
    if (genreKey === 'full') {
      const trending = await fetchJsonWithTimeout<{ data?: AudiusTrack[] }>(
        'https://discoveryprovider.audius.co/v1/tracks/trending?app_name=GigaMusic&limit=20',
        6500
      );
      const tracks = normalizeAudius(trending?.data ?? []).slice(0, 18);
      const payload = {
        genre: genreKey,
        tracks,
        sourceLabel: 'Audius · Canciones completas HD',
      };
      if (tracks.length > 0) {
        searchCache.set(cacheKey, { at: Date.now(), data: payload });
      }
      res.json(payload);
      return;
    }

    // Fetch live full-length Audius trending + official artist catalog highlights
    const seedQueries =
      genreKey === 'urbano'
        ? ['Bad Bunny', 'Karol G', 'Feid']
        : genreKey === 'electronic'
        ? ['Daft Punk', 'Fred again', 'Disclosure']
        : genreKey === 'indie'
        ? ['Tame Impala', 'Arctic Monkeys', 'Clairo']
        : genreKey === 'pop'
        ? ['Dua Lipa', 'The Weeknd', 'Bruno Mars']
        : genreKey === 'rock'
        ? ['Coldplay', 'Linkin Park', 'Muse']
        : ['The Weeknd', 'Dua Lipa', 'Bad Bunny', 'Daft Punk'];

    const [audiusTrend, ...batches] = await Promise.all([
      fetchJsonWithTimeout<{ data?: AudiusTrack[] }>(
        `https://discoveryprovider.audius.co/v1/tracks/search?query=${encodeURIComponent(
          genreKey === 'trending' ? 'electronic pop' : genreKey
        )}&app_name=GigaMusic&limit=8`,
        5500
      ),
      ...seedQueries.map((artist) => searchOfficialTracks(artist, 4)),
    ]);

    const seen = new Set<string>();
    const tracks: NormalizedTrack[] = [];
    const officialFirst: NormalizedTrack[] = [];
    const fullLengthExtras: NormalizedTrack[] = [];

    for (const batch of batches) {
      for (const t of batch.tracks) {
        const k = `${t.title.toLowerCase()}::${t.artist.toLowerCase()}`;
        if (seen.has(k)) continue;
        seen.add(k);
        if (t.isFullLength) {
          fullLengthExtras.push(t);
        } else {
          officialFirst.push(t);
        }
      }
    }

    for (const t of normalizeAudius(audiusTrend?.data ?? []).slice(0, 6)) {
      const k = `${t.title.toLowerCase()}::${t.artist.toLowerCase()}`;
      if (seen.has(k)) continue;
      seen.add(k);
      fullLengthExtras.push(t);
    }

    // Put flagship official tracks with verified high-res art first (Hero looks sharp),
    // followed closely by full-length playable Audius tracks
    for (const t of [...officialFirst.slice(0, 4), ...fullLengthExtras.slice(0, 6), ...officialFirst.slice(4), ...fullLengthExtras.slice(6)]) {
      tracks.push(t);
      if (tracks.length >= 20) break;
    }

    const payload = {
      genre: genreKey,
      tracks,
      sourceLabel: tracks.length > 0 ? 'Audius (Completas) + Apple Music + Deezer' : `Catálogo (${query})`,
    };
    if (tracks.length > 0) {
      searchCache.set(cacheKey, { at: Date.now(), data: payload });
    }
    res.json(payload);
  });

  // SSRF-proof proxy for full-length Audius MP3 streaming with Range/206 seek support
  app.get('/api/music/audius-stream/:id', async (req: Request, res: Response) => {
    const rawId = String(req.params.id || '').trim();
    if (!/^[a-zA-Z0-9]{2,32}$/.test(rawId)) {
      res.status(400).json({ error: 'ID de pista inválido.' });
      return;
    }

    try {
      const headers: Record<string, string> = {
        'User-Agent': 'GigaMusic/1.0',
      };
      if (typeof req.headers.range === 'string') {
        headers.Range = req.headers.range;
      }

      const upstream = await fetch(
        `https://discoveryprovider.audius.co/v1/tracks/${encodeURIComponent(rawId)}/stream?app_name=GigaMusic`,
        { headers, redirect: 'follow' }
      );

      if (!upstream.ok && upstream.status !== 206) {
        res.status(upstream.status).end();
        return;
      }

      const ct = upstream.headers.get('content-type') || 'audio/mpeg';
      const cl = upstream.headers.get('content-length');
      const cr = upstream.headers.get('content-range');
      const ar = upstream.headers.get('accept-ranges') || 'bytes';

      res.status(upstream.status);
      res.setHeader('Content-Type', ct);
      res.setHeader('Accept-Ranges', ar);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      if (cl) res.setHeader('Content-Length', cl);
      if (cr) res.setHeader('Content-Range', cr);

      if (upstream.body) {
        const reader = upstream.body.getReader();
        const pump = async () => {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            if (!res.writableEnded) res.write(Buffer.from(value));
          }
          if (!res.writableEnded) res.end();
        };
        await pump();
      } else {
        const buf = await upstream.arrayBuffer();
        res.send(Buffer.from(buf));
      }
    } catch {
      if (!res.headersSent) {
        res.status(502).json({ error: 'No se pudo transmitir la canción completa.' });
      }
    }
  });

  // Real synchronized LRC lyrics via LRCLIB
  app.get('/api/music/lyrics', async (req: Request, res: Response) => {
    const title = String(req.query.title || '').trim().slice(0, 120);
    const artist = String(req.query.artist || '').trim().slice(0, 120);
    if (!title || !artist) {
      res.json({ syncedLyrics: null, plainLyrics: null, source: null });
      return;
    }

    const cacheKey = `${title.toLowerCase()}::${artist.toLowerCase()}`;
    const hit = lyricsCache.get(cacheKey);
    if (hit && Date.now() - hit.at < CACHE_TTL_MS * 6) {
      res.json(hit.data);
      return;
    }

    interface LrcEntry {
      syncedLyrics?: string | null;
      plainLyrics?: string | null;
      trackName?: string;
      artistName?: string;
    }

    // Try exact match first, then search fallback
    const exact = await fetchJsonWithTimeout<LrcEntry>(
      `https://lrclib.net/api/get?track_name=${encodeURIComponent(title)}&artist_name=${encodeURIComponent(artist)}`
    );

    let syncedLyrics = exact?.syncedLyrics || null;
    let plainLyrics = exact?.plainLyrics || null;

    if (!syncedLyrics) {
      const searchHits = await fetchJsonWithTimeout<LrcEntry[]>(
        `https://lrclib.net/api/search?q=${encodeURIComponent(`${title} ${artist}`)}`
      );
      const best =
        searchHits?.find((h) => Boolean(h.syncedLyrics)) ||
        searchHits?.find((h) => Boolean(h.plainLyrics));
      if (best) {
        syncedLyrics = best.syncedLyrics || null;
        plainLyrics = best.plainLyrics || plainLyrics;
      }
    }

    const payload = {
      syncedLyrics,
      plainLyrics,
      source: syncedLyrics || plainLyrics ? 'LRCLIB' : null,
    };
    lyricsCache.set(cacheKey, { at: Date.now(), data: payload });
    res.json(payload);
  });

  // Safe CORS-free audio proxy for real EQ Web Audio processing & real offline Blob downloads
  app.get('/api/music/audio', async (req: Request, res: Response) => {
    const rawUrl = String(req.query.url || '').trim();
    if (!rawUrl || !isAllowedAudioUrl(rawUrl)) {
      res.status(400).json({ error: 'URL de audio no permitida.' });
      return;
    }

    try {
      const headers: Record<string, string> = {
        'User-Agent': 'GigaMusic/1.0',
      };
      if (typeof req.headers.range === 'string') {
        headers.Range = req.headers.range;
      }

      const upstream = await fetch(rawUrl, { headers });
      if (!upstream.ok && upstream.status !== 206) {
        res.status(upstream.status).end();
        return;
      }

      const rawCt = upstream.headers.get('content-type') || 'audio/mp4';
      const ct = rawCt.includes('x-m4p') ? 'audio/mp4' : rawCt;
      const cl = upstream.headers.get('content-length');
      const cr = upstream.headers.get('content-range');
      const ar = upstream.headers.get('accept-ranges') || 'bytes';

      res.status(upstream.status);
      res.setHeader('Content-Type', ct);
      res.setHeader('Accept-Ranges', ar);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      if (cl) res.setHeader('Content-Length', cl);
      if (cr) res.setHeader('Content-Range', cr);

      const arrayBuf = await upstream.arrayBuffer();
      res.send(Buffer.from(arrayBuf));
    } catch {
      res.status(502).json({ error: 'No se pudo obtener el stream de audio.' });
    }
  });

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(import.meta.dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Giga Music server running on http://localhost:${PORT}`);
  });
}

void startServer();
