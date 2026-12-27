import { resolvePlaybackUrl } from '../audio/audioEngine';
import type { OfflineRecord, Track } from '../types/music';
import { sanitizeDocId } from './offlineUtils';

const DB_NAME = 'auraglass-offline-v2';
const DB_VERSION = 1;
const STORE_NAME = 'tracks';
const CACHE_NAME = 'auraglass-audio-cache-v2';

function openOfflineDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      return reject(new Error('IndexedDB no disponible en este navegador.'));
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'trackId' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('No se pudo abrir el almacenamiento offline.'));
  });
}

interface StoredRow extends OfflineRecord {
  blob?: Blob;
}

function readAudioDuration(file: File): Promise<number> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const probe = new Audio();
    probe.preload = 'metadata';
    const done = (dur: number) => {
      URL.revokeObjectURL(url);
      resolve(Number.isFinite(dur) && dur > 0 ? Math.round(dur) : 0);
    };
    probe.onloadedmetadata = () => done(probe.duration);
    probe.onerror = () => done(0);
    window.setTimeout(() => done(0), 2500);
    probe.src = url;
  });
}

function parseFilenameMetadata(filename: string): { title: string; artist: string } {
  const base = filename.replace(/\.[^.]+$/, '').replace(/_/g, ' ').trim();
  const dashSplit = base.split(/\s+[-–]\s+/);
  if (dashSplit.length >= 2) {
    return {
      artist: dashSplit[0].trim().slice(0, 120) || 'Audio local',
      title: dashSplit.slice(1).join(' - ').trim().slice(0, 160) || base,
    };
  }
  return { title: base.slice(0, 160) || 'Pista importada', artist: 'Archivo local' };
}

/** Import a real audio file (MP3/M4A/WAV/OGG/FLAC) into persistent IndexedDB + Cache API offline storage */
export async function importLocalAudioFile(
  file: File,
  overrides?: { title?: string; artist?: string; album?: string; lrc?: string }
): Promise<OfflineRecord> {
  const parsed = parseFilenameMetadata(file.name);
  const durationSec = await readAudioDuration(file);
  const id = sanitizeDocId(`local-${Date.now()}-${parsed.title.slice(0, 24)}`);

  const track: Track = {
    id,
    title: overrides?.title?.trim() || parsed.title,
    artist: overrides?.artist?.trim() || parsed.artist,
    album: overrides?.album?.trim() || 'Biblioteca importada',
    year: new Date().getFullYear(),
    genre: 'Local',
    durationSec,
    source: 'local',
    isOfficial: true,
    isLocalFile: true,
    lrc: overrides?.lrc,
    officialNote: `Archivo original (${(file.type || 'audio').replace('audio/', '').toUpperCase()})`,
  };

  const record: OfflineRecord = {
    trackId: id,
    track,
    bytes: file.size,
    mimeType: file.type || 'audio/mpeg',
    lrc: overrides?.lrc,
    downloadedAt: Date.now(),
  };

  await persistRecord(record, file);
  return record;
}

/** Download real official audio bytes through our CORS-free proxy and store in IndexedDB + Cache API */
export async function downloadTrackOffline(
  track: Track,
  onProgress?: (pct: number) => void
): Promise<OfflineRecord> {
  const existing = await getOfflineAudioBlob(track.id);
  if (existing && track.isLocalFile) {
    onProgress?.(100);
    return {
      trackId: track.id,
      track,
      bytes: existing.size,
      mimeType: existing.type || 'audio/mpeg',
      lrc: track.lrc,
      downloadedAt: Date.now(),
    };
  }

  if (!track.previewUrl) {
    throw new Error('Esta pista no tiene URL de descarga disponible.');
  }

  onProgress?.(6);
  const proxyUrl = resolvePlaybackUrl(track);
  const response = await fetch(proxyUrl);
  if (!response.ok) {
    throw new Error(`No se pudo descargar el audio (HTTP ${response.status}).`);
  }

  const contentLength = Number(response.headers.get('content-length') || 0);
  let blob: Blob;

  if (response.body && contentLength > 0) {
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let received = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        chunks.push(value);
        received += value.length;
        onProgress?.(Math.min(96, Math.max(8, Math.round((received / contentLength) * 95))));
      }
    }
    blob = new Blob(chunks as BlobPart[], {
      type: response.headers.get('content-type') || 'audio/mp4',
    });
  } else {
    blob = await response.blob();
    onProgress?.(92);
  }

  if (blob.size < 1024) {
    throw new Error('El audio descargado está vacío o dañado.');
  }

  const record: OfflineRecord = {
    trackId: track.id,
    track,
    bytes: blob.size,
    mimeType: blob.type || 'audio/mp4',
    lrc: track.lrc,
    translationLrc: track.translationLrc,
    downloadedAt: Date.now(),
  };

  await persistRecord(record, blob);
  onProgress?.(100);
  return record;
}

async function persistRecord(record: OfflineRecord, blob: Blob): Promise<void> {
  const db = await openOfflineDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put({ ...record, blob } satisfies StoredRow);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Error guardando audio offline en IndexedDB.'));
  });

  if (typeof caches !== 'undefined') {
    try {
      const cache = await caches.open(CACHE_NAME);
      const cacheKey = `/offline-audio/${encodeURIComponent(record.trackId)}`;
      await cache.put(
        cacheKey,
        new Response(blob, {
          headers: {
            'Content-Type': record.mimeType,
            'X-AuraGlass-Title': encodeURIComponent(record.track.title),
          },
        })
      );
    } catch {
      // Optional Cache API mirror
    }
  }
}

/** Update stored lyrics for an existing offline record (e.g. after LRCLIB fetch) */
export async function updateOfflineLyrics(trackId: string, lrc: string): Promise<void> {
  try {
    const db = await openOfflineDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(trackId);
      req.onsuccess = () => {
        const row = req.result as StoredRow | undefined;
        if (!row) return resolve();
        row.lrc = lrc;
        row.track = { ...row.track, lrc };
        store.put(row);
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // Non-fatal
  }
}

/** List all offline records (metadata only) */
export async function listOfflineRecords(): Promise<OfflineRecord[]> {
  try {
    const db = await openOfflineDb();
    return await new Promise<OfflineRecord[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => {
        const rows = (req.result as StoredRow[]) || [];
        resolve(
          rows
            .map(({ blob: _blob, ...meta }) => meta)
            .sort((a, b) => b.downloadedAt - a.downloadedAt)
        );
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

/** Retrieve offline audio Blob from IndexedDB or Cache API fallback */
export async function getOfflineAudioBlob(trackId: string): Promise<Blob | null> {
  try {
    const db = await openOfflineDb();
    const row = await new Promise<StoredRow | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(trackId);
      req.onsuccess = () => resolve(req.result as StoredRow | undefined);
      req.onerror = () => reject(req.error);
    });
    if (row?.blob) return row.blob;
  } catch {
    // Fallback to Cache API
  }

  if (typeof caches !== 'undefined') {
    try {
      const cache = await caches.open(CACHE_NAME);
      const hit = await cache.match(`/offline-audio/${encodeURIComponent(trackId)}`);
      if (hit) return await hit.blob();
    } catch {
      // Ignore
    }
  }
  return null;
}

/** Remove one downloaded/imported track from IndexedDB + Cache API */
export async function removeOfflineTrack(trackId: string): Promise<void> {
  try {
    const db = await openOfflineDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(trackId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Continue cleanup
  }

  if (typeof caches !== 'undefined') {
    try {
      const cache = await caches.open(CACHE_NAME);
      await cache.delete(`/offline-audio/${encodeURIComponent(trackId)}`);
    } catch {
      // Ignore
    }
  }
}

/** Remove all downloaded/imported tracks */
export async function clearAllOfflineTracks(): Promise<void> {
  try {
    const db = await openOfflineDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore
  }

  if (typeof caches !== 'undefined') {
    try {
      await caches.delete(CACHE_NAME);
    } catch {
      // Ignore
    }
  }
}
