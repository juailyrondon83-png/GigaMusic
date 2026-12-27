import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { sanitizeDocId } from '../offline/offlineUtils';
import type { Playlist, Track, UserPreferences, UserStats } from '../types/music';
import { db, handleFirestoreError, OperationType } from './firebase';

export const DEFAULT_PREFERENCES: UserPreferences = {
  dataSaver: false,
  crossfadeSec: 4,
  normalizeVolume: true,
  masteringMode: 'studio',
  karaokeFontSize: 'md',
  karaokeOffsetMs: 0,
  showTranslations: true,
  reducedMotion: false,
};

export interface CloudUserData {
  displayName: string;
  preferences: UserPreferences;
  stats: UserStats;
  savedTracks: Track[];
  playlists: Playlist[];
}

function clampString(val: string | undefined | null, maxLen: number, fallback = ''): string {
  return (val ?? fallback).trim().slice(0, maxLen);
}

function clampNumber(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, val));
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

/** Ensure owner's private profile document exists in Firestore */
export async function ensureUserProfile(user: User, localPrefs?: UserPreferences): Promise<void> {
  if (!user.emailVerified) return;
  const userId = user.uid;
  const path = `users/${userId}`;
  try {
    const ref = doc(db, 'users', userId);
    const snap = await getDoc(ref);
    if (snap.exists()) return;

    const prefs = localPrefs ?? DEFAULT_PREFERENCES;
    await setDoc(ref, {
      uid: userId,
      displayName: clampString(user.displayName || user.email?.split('@')[0], 80, 'Oyente Giga Music'),
      email: clampString(user.email, 160),
      avatarSeed: sanitizeDocId(userId).slice(0, 64),
      dataSaver: Boolean(prefs.dataSaver),
      crossfadeSec: clampNumber(prefs.crossfadeSec, 0, 12),
      normalizeVolume: Boolean(prefs.normalizeVolume),
      karaokeFontSize: ['sm', 'md', 'lg'].includes(prefs.karaokeFontSize) ? prefs.karaokeFontSize : 'md',
      karaokeOffsetMs: clampNumber(prefs.karaokeOffsetMs, -500, 500),
      showTranslations: Boolean(prefs.showTranslations),
      reducedMotion: Boolean(prefs.reducedMotion),
      listeningSeconds: 0,
      streakDays: 1,
      lastListenDate: todayIso(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/** Load user profile, saved tracks (bounded to 100), and playlists (bounded to 50) */
export async function loadCloudUserData(user: User): Promise<CloudUserData | null> {
  const userId = user.uid;
  const profilePath = `users/${userId}`;
  try {
    const profileSnap = await getDoc(doc(db, 'users', userId));
    const profileData = profileSnap.exists() ? profileSnap.data() : null;

    const savedQuery = query(
      collection(db, 'users', userId, 'savedTracks'),
      where('ownerId', '==', userId),
      limit(100)
    );
    const playlistQuery = query(
      collection(db, 'users', userId, 'playlists'),
      where('ownerId', '==', userId),
      limit(50)
    );

    const [savedSnap, playlistSnap] = await Promise.all([
      getDocs(savedQuery),
      getDocs(playlistQuery),
    ]);

    const savedTracks: Track[] = savedSnap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.trackId || d.id),
        title: String(data.title || 'Pista sin título'),
        artist: String(data.artist || 'Artista'),
        album: String(data.album || ''),
        year: 2026,
        genre: String(data.genre || 'General'),
        durationSec: Number(data.durationSec || 0),
        source: (data.source === 'itunes' || data.source === 'official' ? data.source : 'local'),
        isOfficial: Boolean(data.isOfficial),
        coverUrl: data.coverUrl ? String(data.coverUrl) : undefined,
      };
    });

    const playlists: Playlist[] = playlistSnap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ownerId: String(data.ownerId || userId),
        name: String(data.name || 'Playlist'),
        description: String(data.description || ''),
        accentHue: Number(data.accentHue ?? 210),
        trackIds: Array.isArray(data.trackIds) ? data.trackIds.map(String) : [],
      };
    });

    const preferences: UserPreferences = profileData
      ? {
          dataSaver: Boolean(profileData.dataSaver),
          crossfadeSec: clampNumber(Number(profileData.crossfadeSec ?? 4), 0, 12),
          normalizeVolume: Boolean(profileData.normalizeVolume ?? true),
          karaokeFontSize: ['sm', 'md', 'lg'].includes(profileData.karaokeFontSize)
            ? profileData.karaokeFontSize
            : 'md',
          karaokeOffsetMs: clampNumber(Number(profileData.karaokeOffsetMs ?? 0), -500, 500),
          showTranslations: Boolean(profileData.showTranslations ?? true),
          reducedMotion: Boolean(profileData.reducedMotion ?? false),
        }
      : DEFAULT_PREFERENCES;

    const stats: UserStats = profileData
      ? {
          listeningSeconds: Number(profileData.listeningSeconds ?? 0),
          streakDays: Number(profileData.streakDays ?? 1),
          lastListenDate: String(profileData.lastListenDate ?? todayIso()),
        }
      : { listeningSeconds: 0, streakDays: 1, lastListenDate: todayIso() };

    return {
      displayName: clampString(profileData?.displayName || user.displayName, 80, 'Oyente Giga Music'),
      preferences,
      stats,
      savedTracks,
      playlists,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, profilePath);
  }
}

/** Update owner's preferences in Firestore */
export async function syncPreferencesToCloud(user: User, prefs: UserPreferences): Promise<void> {
  if (!user.emailVerified) return;
  const path = `users/${user.uid}`;
  try {
    await updateDoc(doc(db, 'users', user.uid), {
      dataSaver: Boolean(prefs.dataSaver),
      crossfadeSec: clampNumber(prefs.crossfadeSec, 0, 12),
      normalizeVolume: Boolean(prefs.normalizeVolume),
      karaokeFontSize: ['sm', 'md', 'lg'].includes(prefs.karaokeFontSize) ? prefs.karaokeFontSize : 'md',
      karaokeOffsetMs: clampNumber(prefs.karaokeOffsetMs, -500, 500),
      showTranslations: Boolean(prefs.showTranslations),
      reducedMotion: Boolean(prefs.reducedMotion),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/** Update listening stats in Firestore */
export async function syncStatsToCloud(user: User, stats: UserStats): Promise<void> {
  if (!user.emailVerified) return;
  const path = `users/${user.uid}`;
  try {
    await updateDoc(doc(db, 'users', user.uid), {
      listeningSeconds: clampNumber(Math.round(stats.listeningSeconds), 0, 100000000),
      streakDays: clampNumber(Math.round(stats.streakDays), 0, 10000),
      lastListenDate: clampString(stats.lastListenDate, 16, todayIso()),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/** Save a track to owner's cloud library */
export async function saveTrackToCloud(user: User, track: Track): Promise<void> {
  if (!user.emailVerified) return;
  const trackId = sanitizeDocId(track.id);
  const path = `users/${user.uid}/savedTracks/${trackId}`;
  try {
    const payload: Record<string, unknown> = {
      ownerId: user.uid,
      trackId,
      title: clampString(track.title, 160, 'Sin título'),
      artist: clampString(track.artist, 120, 'Artista'),
      album: clampString(track.album, 160, ''),
      durationSec: clampNumber(track.durationSec || 0, 0, 7200),
      source:
        track.source === 'itunes' || track.source === 'official'
          ? track.source
          : track.source === 'audius'
            ? 'official'
            : 'local',
      genre: clampString(track.genre, 64, 'General'),
      isOfficial: Boolean(track.isOfficial),
      createdAt: serverTimestamp(),
    };
    if (track.coverUrl) {
      payload.coverUrl = clampString(track.coverUrl, 512);
    }
    await setDoc(doc(db, 'users', user.uid, 'savedTracks', trackId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

/** Remove a saved track from owner's cloud library */
export async function removeTrackFromCloud(user: User, trackIdRaw: string): Promise<void> {
  if (!user.emailVerified) return;
  const trackId = sanitizeDocId(trackIdRaw);
  const path = `users/${user.uid}/savedTracks/${trackId}`;
  try {
    await deleteDoc(doc(db, 'users', user.uid, 'savedTracks', trackId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/** Create a playlist in owner's cloud library */
export async function createPlaylistInCloud(user: User, playlist: Playlist): Promise<void> {
  if (!user.emailVerified) return;
  const playlistId = sanitizeDocId(playlist.id);
  const path = `users/${user.uid}/playlists/${playlistId}`;
  try {
    await setDoc(doc(db, 'users', user.uid, 'playlists', playlistId), {
      ownerId: user.uid,
      name: clampString(playlist.name, 80, 'Nueva Playlist'),
      description: clampString(playlist.description, 240, ''),
      accentHue: clampNumber(Math.round(playlist.accentHue), 0, 360),
      trackIds: playlist.trackIds.slice(0, 50).map((id) => sanitizeDocId(id)),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

/** Update track list of an existing playlist */
export async function updatePlaylistTracksInCloud(
  user: User,
  playlistIdRaw: string,
  trackIds: string[]
): Promise<void> {
  if (!user.emailVerified) return;
  const playlistId = sanitizeDocId(playlistIdRaw);
  const path = `users/${user.uid}/playlists/${playlistId}`;
  try {
    await updateDoc(doc(db, 'users', user.uid, 'playlists', playlistId), {
      trackIds: trackIds.slice(0, 50).map((id) => sanitizeDocId(id)),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/** Delete a playlist from owner's cloud library */
export async function deletePlaylistFromCloud(user: User, playlistIdRaw: string): Promise<void> {
  if (!user.emailVerified) return;
  const playlistId = sanitizeDocId(playlistIdRaw);
  const path = `users/${user.uid}/playlists/${playlistId}`;
  try {
    await deleteDoc(doc(db, 'users', user.uid, 'playlists', playlistId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
