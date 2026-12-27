import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { onAuthStateChanged } from 'firebase/auth';
import { Disc3, Search, Upload, WifiOff } from 'lucide-react';
import { audioEngine } from './audio/audioEngine';
import { buildProceduralPalette, extractPaletteFromCover } from './audio/colorPalette';
import { EQ_PRESETS } from './audio/eqConfig';
import {
  createPlaylistInCloud,
  DEFAULT_PREFERENCES,
  deletePlaylistFromCloud,
  ensureUserProfile,
  loadCloudUserData,
  removeTrackFromCloud,
  saveTrackToCloud,
  syncPreferencesToCloud,
  syncStatsToCloud,
  updatePlaylistTracksInCloud,
} from './firebase/cloudSync';
import { auth } from './firebase/firebase';
import { GlassNavBar } from './glass/GlassNavBar';
import { GlassSurface } from './glass/GlassSurface';
import { EqualizerModal } from './components/EqualizerModal';
import { GigaLogo } from './components/GigaLogo';
import { MiniPlayer } from './components/MiniPlayer';
import { NeonSplash } from './components/NeonSplash';
import { ProceduralAvatar } from './components/ProceduralAvatar';
import { ShareCardModal } from './components/ShareCardModal';
import {
  clearAllOfflineTracks,
  downloadTrackOffline,
  getOfflineAudioBlob,
  importLocalAudioFile,
  listOfflineRecords,
  removeOfflineTrack,
  updateOfflineLyrics,
} from './offline/offlineStore';
import { fetchFeaturedTracks, fetchSyncedLyrics } from './search/searchAdapter';
import type {
  AppTab,
  AudioPalette,
  EqualizerPresetId,
  OfflineRecord,
  OfflineState,
  Playlist,
  RepeatMode,
  SleepTimerOption,
  Track,
  UserPreferences,
  UserStats,
} from './types/music';
import { downloadPlaylistHtmlFile } from './utils/playlistExporter';
import { HomeView } from './views/HomeView';
import { MusicView, type PlayerPanel } from './views/MusicView';
import { ProfileView } from './views/ProfileView';
import { SavedView } from './views/SavedView';
import { SearchView } from './views/SearchView';

const LS_SAVED = 'auraglass-saved-tracks-v2';
const LS_PLAYLISTS = 'auraglass-playlists-v2';
const LS_PREFS = 'auraglass-prefs-v2';
const LS_STATS = 'auraglass-stats-v2';
const LS_RECENT = 'auraglass-recent-v2';
const LS_AVATAR = 'giga-avatar-v1';

const DEFAULT_PALETTE: AudioPalette = buildProceduralPalette('Giga Music', 'Liquid Glass');

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota issues
  }
}

export default function App() {
  const skipSplashInitially = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('autostart') === '1';
  }, []);

  const [showSplash, setShowSplash] = useState(!skipSplashInitially);
  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [playerPanel, setPlayerPanel] = useState<PlayerPanel>('cover');
  const [karaokeFullscreen, setKaraokeFullscreen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  // Firebase Auth & Custom Avatar
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(() => {
    try {
      return localStorage.getItem(LS_AVATAR);
    } catch {
      return null;
    }
  });

  // Live official featured catalog (no synthetic demo tracks)
  const [featuredGenre, setFeaturedGenre] = useState('trending');
  const [featuredTracks, setFeaturedTracks] = useState<Track[]>([]);
  const [featuredLoading, setFeaturedLoading] = useState(true);
  const [sourceLabel, setSourceLabel] = useState('Apple Music / iTunes + Deezer');

  // Library state (synced with localStorage & Firestore)
  const [savedTracks, setSavedTracks] = useState<Track[]>(() => readJson<Track[]>(LS_SAVED, []));
  const [playlists, setPlaylists] = useState<Playlist[]>(() => readJson<Playlist[]>(LS_PLAYLISTS, []));
  const [preferences, setPreferences] = useState<UserPreferences>(() => ({
    ...DEFAULT_PREFERENCES,
    ...readJson<Partial<UserPreferences>>(LS_PREFS, {}),
  }));
  const [stats, setStats] = useState<UserStats>(() =>
    readJson<UserStats>(LS_STATS, {
      listeningSeconds: 0,
      streakDays: 1,
      lastListenDate: new Date().toISOString().slice(0, 10),
    })
  );
  const [recentIds, setRecentIds] = useState<string[]>(() => readJson<string[]>(LS_RECENT, []));

  // Offline storage (real downloaded previews + user imported MP3/M4A/WAV/FLAC)
  const [offlineRecords, setOfflineRecords] = useState<OfflineRecord[]>([]);
  const [offlineMap, setOfflineMap] = useState<Record<string, OfflineState>>({});

  // Player state
  const [queue, setQueue] = useState<Track[]>([]);
  const [currentTrack, setCurrentTrack] = useState<Track | null>(null);
  const [lyricsLoading, setLyricsLoading] = useState(false);
  const [palette, setPalette] = useState<AudioPalette>(DEFAULT_PALETTE);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTimeSec, setCurrentTimeSec] = useState(0);
  const [durationSec, setDurationSec] = useState(30);
  const [volume, setVolume] = useState(0.88);
  const [muted, setMuted] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('all');
  const [playbackRate, setPlaybackRate] = useState(1);

  // EQ & Sleep Timer
  const [eqOpen, setEqOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [eqPreset, setEqPreset] = useState<EqualizerPresetId>('flat');
  const [eqGains, setEqGains] = useState<[number, number, number, number, number]>([0, 0, 0, 0, 0]);
  const [sleepTimer, setSleepTimer] = useState<SleepTimerOption>('off');
  const [sleepRemainingSec, setSleepRemainingSec] = useState<number | null>(null);

  // Transient toast & refs
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const loadedTrackIdRef = useRef<string | null>(null);
  const sleepTimerRef = useRef<SleepTimerOption>('off');
  sleepTimerRef.current = sleepTimer;
  const offlineMapRef = useRef<Record<string, OfflineState>>({});
  offlineMapRef.current = offlineMap;
  const globalImportRef = useRef<HTMLInputElement>(null);
  const fetchedLyricsIdsRef = useRef<Set<string>>(new Set());
  const pendingCloudSyncRef = useRef<number | null>(null);

  const notify = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2800);
  }, []);

  // Combined known tracks lookup
  const allTracks = useMemo(() => {
    const map = new Map<string, Track>();
    for (const r of offlineRecords) map.set(r.track.id, r.track);
    for (const t of featuredTracks) if (!map.has(t.id)) map.set(t.id, t);
    for (const t of savedTracks) if (!map.has(t.id)) map.set(t.id, t);
    for (const t of queue) if (!map.has(t.id)) map.set(t.id, t);
    return Array.from(map.values());
  }, [featuredTracks, offlineRecords, queue, savedTracks]);

  const savedIds = useMemo(() => new Set(savedTracks.map((t) => t.id)), [savedTracks]);
  const offlineFallbackTracks = useMemo(
    () => offlineRecords.map((r) => r.track),
    [offlineRecords]
  );

  // Apply chromatic palette to CSS custom properties smoothly
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--aura-primary', palette.primary);
    root.style.setProperty('--aura-secondary', palette.secondary);
    root.style.setProperty('--aura-accent', palette.accent);
    root.style.setProperty('--aura-deep', palette.deep);
    root.style.setProperty('--aura-glow', palette.glow);
  }, [palette]);

  // Extract palette when active track changes
  useEffect(() => {
    if (!currentTrack) {
      setPalette(DEFAULT_PALETTE);
      return;
    }
    let active = true;
    void extractPaletteFromCover(currentTrack.coverUrl, currentTrack.title, currentTrack.artist).then(
      (nextPalette) => {
        if (active) setPalette(nextPalette);
      }
    );
    return () => {
      active = false;
    };
  }, [currentTrack?.artist, currentTrack?.coverUrl, currentTrack?.title]);

  // Auto-fetch real synchronized lyrics from LRCLIB when active track changes
  useEffect(() => {
    if (!currentTrack || !isOnline) return;
    if (currentTrack.lrc || currentTrack.plainLyrics) return;
    if (currentTrack.isLocalFile && currentTrack.artist === 'Archivo local') return;
    if (fetchedLyricsIdsRef.current.has(currentTrack.id)) return;

    const controller = new AbortController();
    fetchedLyricsIdsRef.current.add(currentTrack.id);
    setLyricsLoading(true);
    const targetId = currentTrack.id;

    void fetchSyncedLyrics(currentTrack.title, currentTrack.artist, controller.signal)
      .then((res) => {
        if (controller.signal.aborted) return;
        if (!res.syncedLyrics && !res.plainLyrics) return;

        setCurrentTrack((prev) =>
          prev && prev.id === targetId
            ? {
                ...prev,
                lrc: res.syncedLyrics ?? prev.lrc,
                plainLyrics: res.plainLyrics ?? prev.plainLyrics,
              }
            : prev
        );
        setQueue((prev) =>
          prev.map((t) =>
            t.id === targetId
              ? {
                  ...t,
                  lrc: res.syncedLyrics ?? t.lrc,
                  plainLyrics: res.plainLyrics ?? t.plainLyrics,
                }
              : t
          )
        );
        if (res.syncedLyrics && offlineMapRef.current[targetId]?.status === 'offline') {
          void updateOfflineLyrics(targetId, res.syncedLyrics);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLyricsLoading(false);
      });

    return () => {
      controller.abort();
      setLyricsLoading(false);
    };
  }, [currentTrack?.id, currentTrack?.title, currentTrack?.artist, currentTrack?.lrc, currentTrack?.plainLyrics, currentTrack?.isLocalFile, isOnline]);

  // Load real official featured tracks from Express proxy
  const loadFeatured = useCallback(
    async (genre: string) => {
      setFeaturedLoading(true);
      const res = await fetchFeaturedTracks(genre);
      setFeaturedTracks(res.tracks);
      setSourceLabel(res.sourceLabel);
      setFeaturedLoading(false);

      if (res.tracks.length > 0) {
        setCurrentTrack((prev) => prev ?? res.tracks[0]);
        setQueue((prev) => (prev.length > 0 ? prev : res.tracks));
        setDurationSec((prev) => (prev > 0 ? prev : res.tracks[0].durationSec || 30));
      }
    },
    []
  );

  useEffect(() => {
    void loadFeatured(featuredGenre);
  }, [featuredGenre, loadFeatured]);

  // Connectivity & scroll state
  useEffect(() => {
    const onOnline = () => {
      setIsOnline(true);
      notify('Conexión restablecida');
    };
    const onOffline = () => {
      setIsOnline(false);
      notify('Sin conexión · Reproduciendo caché local');
    };
    const onScroll = () => setIsScrolled(window.scrollY > 36);

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('scroll', onScroll);
    };
  }, [notify]);

  // Hydrate real offline records (downloaded previews & imported files) from IndexedDB on boot
  useEffect(() => {
    void listOfflineRecords().then((records) => {
      setOfflineRecords(records);
      setOfflineMap((prev) => {
        const next = { ...prev };
        for (const r of records) {
          next[r.trackId] = {
            status: 'offline',
            progress: 100,
            bytes: r.bytes,
            downloadedAt: r.downloadedAt,
          };
        }
        return next;
      });
      if (records.length > 0) {
        setCurrentTrack((prev) => prev ?? records[0].track);
        setQueue((prev) => (prev.length > 0 ? prev : records.map((r) => r.track)));
      }
    });
  }, []);

  // Firebase Auth listener & cloud library sync
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) return;
      try {
        await ensureUserProfile(nextUser, preferences);
        const cloud = await loadCloudUserData(nextUser);
        if (cloud) {
          setPreferences((prev) => ({
            ...cloud.preferences,
            masteringMode: prev.masteringMode ?? cloud.preferences.masteringMode ?? 'studio',
          }));
          setStats(cloud.stats);
          if (cloud.savedTracks.length > 0) {
            setSavedTracks(cloud.savedTracks);
            writeJson(LS_SAVED, cloud.savedTracks);
          }
          if (cloud.playlists.length > 0) {
            setPlaylists(cloud.playlists);
            writeJson(LS_PLAYLISTS, cloud.playlists);
          }
        }
      } catch {
        // Keep local cache if offline or unverified
      }
    });
    return unsub;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync audio element preferences
  useEffect(() => {
    audioEngine.setVolume(volume);
  }, [volume]);

  useEffect(() => {
    audioEngine.setMuted(muted);
  }, [muted]);

  useEffect(() => {
    audioEngine.setPlaybackRate(playbackRate);
  }, [playbackRate]);

  useEffect(() => {
    audioEngine.setEqGains(eqGains);
  }, [eqGains]);

  useEffect(() => {
    audioEngine.applyNormalization(preferences.normalizeVolume);
  }, [preferences.normalizeVolume]);

  useEffect(() => {
    audioEngine.applyMasteringMode(preferences.masteringMode ?? 'studio');
  }, [preferences.masteringMode]);

  // Persist local preferences / stats
  useEffect(() => {
    writeJson(LS_PREFS, preferences);
  }, [preferences]);

  useEffect(() => {
    writeJson(LS_SAVED, savedTracks);
  }, [savedTracks]);

  useEffect(() => {
    writeJson(LS_PLAYLISTS, playlists);
  }, [playlists]);

  useEffect(() => {
    writeJson(LS_STATS, stats);
  }, [stats]);

  // Load & play a real track (prefers offline Blob when available)
  const playTrack = useCallback(
    async (track: Track, autoPlay = true, contextList?: Track[]) => {
      if (contextList && contextList.length > 0) {
        setQueue(contextList);
      } else {
        setQueue((prev) => (prev.some((t) => t.id === track.id) ? prev : [track, ...prev]));
      }

      if (currentTrack && track.id === currentTrack.id && loadedTrackIdRef.current === track.id) {
        if (isPlaying) {
          audioEngine.pause();
          setIsPlaying(false);
        } else {
          try {
            await audioEngine.play();
            setIsPlaying(true);
          } catch {
            setIsPlaying(false);
            notify('No se pudo reproducir el audio. Intenta otra pista.');
          }
        }
        return;
      }

      setCurrentTrack(track);
      setDurationSec(track.durationSec || 30);
      setCurrentTimeSec(0);
      setRecentIds((prev) => {
        const next = [track.id, ...prev.filter((id) => id !== track.id)].slice(0, 12);
        writeJson(LS_RECENT, next);
        return next;
      });

      const offlineBlob = await getOfflineAudioBlob(track.id);
      if (!offlineBlob && !track.previewUrl) {
        notify('Esta pista no tiene audio disponible. Importa tu archivo o elige otra.');
        setIsPlaying(false);
        return;
      }

      try {
        await audioEngine.loadTrack(track, offlineBlob, preferences.crossfadeSec);
        loadedTrackIdRef.current = track.id;

        if (autoPlay) {
          await audioEngine.play();
          setIsPlaying(true);
        }
      } catch {
        notify(`Error al cargar "${track.title}"`);
        setIsPlaying(false);
      }
    },
    [currentTrack, isPlaying, notify, preferences.crossfadeSec]
  );

  const handleTogglePlay = useCallback(async () => {
    if (!currentTrack) {
      if (featuredTracks.length > 0) {
        await playTrack(featuredTracks[0], true, featuredTracks);
      } else {
        setActiveTab('search');
      }
      return;
    }
    if (loadedTrackIdRef.current !== currentTrack.id) {
      await playTrack(currentTrack, true);
      return;
    }
    if (isPlaying) {
      audioEngine.pause();
      setIsPlaying(false);
    } else {
      try {
        await audioEngine.play();
        setIsPlaying(true);
      } catch {
        setIsPlaying(false);
        notify('No se pudo iniciar la reproducción de esta pista.');
      }
    }
  }, [currentTrack, featuredTracks, isPlaying, notify, playTrack]);

  const handleNext = useCallback(() => {
    if (queue.length === 0 || !currentTrack) return;
    if (repeatMode === 'one') {
      audioEngine.seek(0);
      void audioEngine.play();
      setIsPlaying(true);
      return;
    }
    const idx = queue.findIndex((t) => t.id === currentTrack.id);
    let nextIdx = (idx + 1) % queue.length;
    if (shuffle && queue.length > 1) {
      nextIdx = (idx + 1 + Math.floor(Math.random() * (queue.length - 1))) % queue.length;
    }
    void playTrack(queue[nextIdx], true);
  }, [currentTrack, playTrack, queue, repeatMode, shuffle]);

  const handlePrev = useCallback(() => {
    if (currentTimeSec > 3) {
      audioEngine.seek(0);
      setCurrentTimeSec(0);
      return;
    }
    if (queue.length === 0 || !currentTrack) return;
    const idx = queue.findIndex((t) => t.id === currentTrack.id);
    const prevIdx = (idx - 1 + queue.length) % queue.length;
    void playTrack(queue[prevIdx], true);
  }, [currentTrack, currentTimeSec, playTrack, queue]);

  // Wire HTMLAudioElement time/ended/error events
  useEffect(() => {
    const el = audioEngine.element;
    const onTime = () => setCurrentTimeSec(el.currentTime);
    const onMeta = () => {
      if (Number.isFinite(el.duration) && el.duration > 0) {
        setDurationSec(el.duration);
      }
    };
    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);
    const onError = () => {
      if (!loadedTrackIdRef.current) return;
      setIsPlaying(false);
      notify('No se pudo transmitir el audio. Prueba otra canción o usa una descargada.');
    };
    const onEnded = () => {
      if (sleepTimerRef.current === 'end') {
        setSleepTimer('off');
        setSleepRemainingSec(null);
        setIsPlaying(false);
        notify('Temporizador: reproducción pausada al terminar la pista');
        return;
      }
      if (repeatMode === 'off' && currentTrack) {
        const idx = queue.findIndex((t) => t.id === currentTrack.id);
        if (idx === queue.length - 1) {
          setIsPlaying(false);
          return;
        }
      }
      handleNext();
    };

    el.addEventListener('timeupdate', onTime);
    el.addEventListener('loadedmetadata', onMeta);
    el.addEventListener('play', onPlay);
    el.addEventListener('pause', onPause);
    el.addEventListener('error', onError);
    el.addEventListener('ended', onEnded);
    return () => {
      el.removeEventListener('timeupdate', onTime);
      el.removeEventListener('loadedmetadata', onMeta);
      el.removeEventListener('play', onPlay);
      el.removeEventListener('pause', onPause);
      el.removeEventListener('error', onError);
      el.removeEventListener('ended', onEnded);
    };
  }, [currentTrack, handleNext, notify, queue, repeatMode]);

  // Listening time & streak counter
  useEffect(() => {
    if (!isPlaying) return;
    const id = window.setInterval(() => {
      setStats((prev) => {
        const today = new Date().toISOString().slice(0, 10);
        const next: UserStats = {
          listeningSeconds: prev.listeningSeconds + 1,
          streakDays: prev.lastListenDate === today ? prev.streakDays : prev.streakDays + 1,
          lastListenDate: today,
        };
        if (user && user.emailVerified && next.listeningSeconds % 25 === 0) {
          void syncStatsToCloud(user, next).catch(() => {});
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [isPlaying, user]);

  // Sleep timer countdown
  useEffect(() => {
    if (typeof sleepTimer !== 'number') {
      setSleepRemainingSec(null);
      return;
    }
    setSleepRemainingSec(sleepTimer * 60);
    const id = window.setInterval(() => {
      setSleepRemainingSec((prev) => {
        if (prev === null) return null;
        if (prev <= 1) {
          audioEngine.pause();
          setIsPlaying(false);
          setSleepTimer('off');
          notify('Temporizador finalizado · Música en pausa');
          return null;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [notify, sleepTimer]);

  // Media Session API (lock screen & hardware media keys)
  useEffect(() => {
    if (!currentTrack || typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: currentTrack.title,
        artist: currentTrack.artist,
        album: currentTrack.album,
        artwork: currentTrack.coverUrl ? [{ src: currentTrack.coverUrl, sizes: '512x512' }] : [],
      });
      navigator.mediaSession.setActionHandler('play', () => void handleTogglePlay());
      navigator.mediaSession.setActionHandler('pause', () => void handleTogglePlay());
      navigator.mediaSession.setActionHandler('previoustrack', handlePrev);
      navigator.mediaSession.setActionHandler('nexttrack', handleNext);
    } catch {
      // Ignore on unsupported browsers
    }
  }, [currentTrack, handleNext, handlePrev, handleTogglePlay]);

  // Global keyboard shortcuts: Space, ArrowLeft/Right, M, K
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      ) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        void handleTogglePlay();
      } else if (e.key === 'ArrowRight') {
        const nextT = Math.min(durationSec, currentTimeSec + 5);
        audioEngine.seek(nextT);
        setCurrentTimeSec(nextT);
      } else if (e.key === 'ArrowLeft') {
        const nextT = Math.max(0, currentTimeSec - 5);
        audioEngine.seek(nextT);
        setCurrentTimeSec(nextT);
      } else if (e.key.toLowerCase() === 'm') {
        setMuted((m) => !m);
      } else if (e.key.toLowerCase() === 'k') {
        setActiveTab('music');
        setPlayerPanel((p) => (p === 'karaoke' ? 'cover' : 'karaoke'));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [currentTimeSec, durationSec, handleTogglePlay]);

  // Import real local audio files (MP3 / M4A / WAV / OGG / FLAC)
  const handleImportFiles = useCallback(
    async (files: FileList | File[]) => {
      const list = Array.from(files).filter((f) => f.type.startsWith('audio/') || /\.(mp3|m4a|wav|ogg|flac|aac)$/i.test(f.name));
      if (list.length === 0) {
        notify('Selecciona archivos de audio válidos (MP3, M4A, WAV, FLAC, OGG).');
        return;
      }

      notify(`Importando ${list.length} archivo${list.length > 1 ? 's' : ''}...`);
      const imported: OfflineRecord[] = [];
      for (const file of list) {
        try {
          const rec = await importLocalAudioFile(file);
          imported.push(rec);
        } catch {
          // Skip unreadable file
        }
      }

      if (imported.length === 0) {
        notify('No se pudo importar ningún archivo de audio.');
        return;
      }

      setOfflineRecords((prev) => {
        const ids = new Set(imported.map((r) => r.trackId));
        return [...imported, ...prev.filter((r) => !ids.has(r.trackId))];
      });
      setOfflineMap((prev) => {
        const next = { ...prev };
        for (const r of imported) {
          next[r.trackId] = {
            status: 'offline',
            progress: 100,
            bytes: r.bytes,
            downloadedAt: r.downloadedAt,
          };
        }
        return next;
      });
      const firstTrack = imported[0].track;
      setQueue((prev) => [...imported.map((r) => r.track), ...prev]);
      notify(
        imported.length === 1
          ? `Importada "${firstTrack.title}" sin conexión`
          : `${imported.length} canciones importadas y listas offline`
      );
      void playTrack(firstTrack, true);
    },
    [notify, playTrack]
  );

  // Import custom .lrc lyrics file into active track
  const handleImportLrc = useCallback(
    (lrcContent: string) => {
      if (!currentTrack || !lrcContent.trim()) return;
      const targetId = currentTrack.id;
      setCurrentTrack((prev) => (prev && prev.id === targetId ? { ...prev, lrc: lrcContent } : prev));
      setQueue((prev) => prev.map((t) => (t.id === targetId ? { ...t, lrc: lrcContent } : t)));
      if (offlineMap[targetId]?.status === 'offline') {
        void updateOfflineLyrics(targetId, lrcContent);
      }
      notify('Letra personalizada cargada en el karaoke');
    },
    [currentTrack, notify, offlineMap]
  );

  // Library mutations
  const handleToggleSave = useCallback(
    (track: Track) => {
      const exists = savedIds.has(track.id);
      if (exists) {
        setSavedTracks((prev) => prev.filter((t) => t.id !== track.id));
        notify(`Quitada "${track.title}" de guardados`);
        if (user && user.emailVerified) {
          void removeTrackFromCloud(user, track.id).catch(() => {});
        }
      } else {
        setSavedTracks((prev) => [track, ...prev]);
        notify(`Guardada "${track.title}"`);
        if (user && user.emailVerified) {
          void saveTrackToCloud(user, track).catch(() => {});
        }
      }
    },
    [notify, savedIds, user]
  );

  const handleDownloadOffline = useCallback(
    async (track: Track) => {
      if (offlineMap[track.id]?.status === 'offline') {
        notify(`"${track.title}" ya está disponible sin conexión`);
        return;
      }
      setOfflineMap((prev) => ({
        ...prev,
        [track.id]: { status: 'downloading', progress: 4 },
      }));

      try {
        const record = await downloadTrackOffline(track, (progress) => {
          setOfflineMap((prev) => ({
            ...prev,
            [track.id]: { status: 'downloading', progress },
          }));
        });
        setOfflineRecords((prev) => [record, ...prev.filter((r) => r.trackId !== record.trackId)]);
        setOfflineMap((prev) => ({
          ...prev,
          [track.id]: {
            status: 'offline',
            progress: 100,
            bytes: record.bytes,
            downloadedAt: record.downloadedAt,
          },
        }));
        notify(`Descargada "${track.title}" para escuchar sin conexión`);
      } catch (err) {
        setOfflineMap((prev) => ({
          ...prev,
          [track.id]: {
            status: 'error',
            progress: 0,
            error: err instanceof Error ? err.message : 'Error de descarga',
          },
        }));
        notify(`No se pudo descargar "${track.title}"`);
      }
    },
    [notify, offlineMap]
  );

  const handleRemoveDownload = useCallback(
    async (trackId: string) => {
      await removeOfflineTrack(trackId);
      setOfflineRecords((prev) => prev.filter((r) => r.trackId !== trackId));
      setOfflineMap((prev) => ({
        ...prev,
        [trackId]: { status: 'cloud', progress: 0 },
      }));
      notify('Archivo eliminado del dispositivo');
    },
    [notify]
  );

  const handleClearAllDownloads = useCallback(async () => {
    await clearAllOfflineTracks();
    setOfflineRecords([]);
    setOfflineMap({});
    notify('Se liberó todo el espacio offline');
  }, [notify]);

  const handleCreatePlaylist = useCallback(
    (name: string, description: string, initialTrackIds?: string[]) => {
      const chosenIds =
        initialTrackIds && initialTrackIds.length > 0
          ? initialTrackIds.slice(0, 50)
          : currentTrack
            ? [currentTrack.id]
            : [];
      const playlist: Playlist = {
        id: `pl-${Date.now()}`,
        ownerId: user?.uid || 'local',
        name,
        description,
        accentHue: Math.floor(Math.random() * 360),
        trackIds: chosenIds,
      };
      setPlaylists((prev) => [playlist, ...prev]);
      notify(`Playlist "${name}" creada`);
      if (user && user.emailVerified) {
        void createPlaylistInCloud(user, playlist).catch(() => {});
      }
    },
    [currentTrack, notify, user]
  );

  const handleDeletePlaylist = useCallback(
    (playlistId: string) => {
      setPlaylists((prev) => prev.filter((p) => p.id !== playlistId));
      notify('Playlist eliminada');
      if (user && user.emailVerified) {
        void deletePlaylistFromCloud(user, playlistId).catch(() => {});
      }
    },
    [notify, user]
  );

  const handleAddTrackToPlaylist = useCallback(
    (playlistId: string, trackId: string) => {
      setPlaylists((prev) =>
        prev.map((pl) => {
          if (pl.id !== playlistId) return pl;
          if (pl.trackIds.includes(trackId)) return pl;
          const nextIds = [...pl.trackIds, trackId].slice(0, 50);
          if (user && user.emailVerified) {
            void updatePlaylistTracksInCloud(user, playlistId, nextIds).catch(() => {});
          }
          notify(`Añadida a "${pl.name}"`);
          return { ...pl, trackIds: nextIds };
        })
      );
    },
    [notify, user]
  );

  const handleRemoveTrackFromPlaylist = useCallback(
    (playlistId: string, trackId: string) => {
      setPlaylists((prev) =>
        prev.map((pl) => {
          if (pl.id !== playlistId) return pl;
          const nextIds = pl.trackIds.filter((id) => id !== trackId);
          if (user && user.emailVerified) {
            void updatePlaylistTracksInCloud(user, playlistId, nextIds).catch(() => {});
          }
          notify(`Quitada de "${pl.name}"`);
          return { ...pl, trackIds: nextIds };
        })
      );
    },
    [notify, user]
  );

  const handleSharePlaylistHtml = useCallback(
    (playlist: Playlist) => {
      const resolvedTracks = playlist.trackIds
        .map((id) => allTracks.find((t) => t.id === id))
        .filter((t): t is Track => Boolean(t));
      const filename = downloadPlaylistHtmlFile({
        playlist,
        tracks: resolvedTracks,
        creatorName: user?.displayName || 'Oyente Giga Music',
        creatorAvatarUrl: avatarUrl || user?.photoURL,
        appUrl: typeof window !== 'undefined' ? window.location.origin : 'https://gigamusic.app',
      });
      notify(`Playlist exportada (${filename}) — ábrela en Chrome`);
    },
    [allTracks, avatarUrl, notify, user]
  );

  const handleChangeAvatar = useCallback(
    (dataUrl: string) => {
      setAvatarUrl(dataUrl);
      try {
        localStorage.setItem(LS_AVATAR, dataUrl);
      } catch {
        notify('Foto aplicada (almacenamiento local lleno)');
        return;
      }
      notify('Foto de perfil actualizada');
    },
    [notify]
  );

  const handleRemoveAvatar = useCallback(() => {
    setAvatarUrl(null);
    try {
      localStorage.removeItem(LS_AVATAR);
    } catch {
      // Ignore
    }
    notify('Foto de perfil eliminada');
  }, [notify]);

  const handleUpdatePrefs = useCallback(
    (patch: Partial<UserPreferences>) => {
      setPreferences((prev) => {
        const next = { ...prev, ...patch };
        if (user && user.emailVerified) {
          if (pendingCloudSyncRef.current) window.clearTimeout(pendingCloudSyncRef.current);
          pendingCloudSyncRef.current = window.setTimeout(() => {
            void syncPreferencesToCloud(user, next).catch(() => {});
          }, 900);
        }
        return next;
      });
    },
    [user]
  );

  const handlePlayAlbum = useCallback(
    (trackIds: string[]) => {
      const resolved = trackIds
        .map((id) => allTracks.find((t) => t.id === id))
        .filter((t): t is Track => Boolean(t));
      if (resolved.length === 0) return;
      void playTrack(resolved[0], true, resolved);
      setActiveTab('music');
    },
    [allTracks, playTrack]
  );

  const handleQueueTrack = useCallback(
    (track: Track) => {
      setQueue((prev) => {
        if (prev.some((t) => t.id === track.id)) {
          notify(`"${track.title}" ya está en la cola`);
          return prev;
        }
        notify(`Añadida "${track.title}" a la cola`);
        return [...prev, track];
      });
    },
    [notify]
  );

  const handleMoveQueueItem = (index: number, delta: -1 | 1) => {
    setQueue((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(index, 1);
      copy.splice(target, 0, item);
      return copy;
    });
  };

  const handleRemoveQueueItem = (index: number) => {
    setQueue((prev) => {
      if (prev.length <= 1) return prev;
      return prev.filter((_, i) => i !== index);
    });
  };

  const handleSelectEqPreset = (presetId: EqualizerPresetId) => {
    setEqPreset(presetId);
    const found = EQ_PRESETS.find((p) => p.id === presetId);
    if (found) setEqGains([...found.gains] as [number, number, number, number, number]);
  };

  const handleChangeEqGain = (idx: number, val: number) => {
    setEqPreset('custom');
    setEqGains((prev) => {
      const next = [...prev] as [number, number, number, number, number];
      next[idx] = val;
      return next;
    });
  };

  const progressPct = (currentTimeSec / Math.max(1, durationSec || 1)) * 100;

  return (
    <div
      className={`relative min-h-screen overflow-x-hidden bg-[#05060b] text-slate-100 ${
        preferences.reducedMotion ? 'reduce-motion' : ''
      }`}
    >
      {/* Hidden global audio importer */}
      <input
        ref={globalImportRef}
        type="file"
        accept="audio/*,.mp3,.m4a,.wav,.ogg,.flac,.aac"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            void handleImportFiles(e.target.files);
          }
          e.target.value = '';
        }}
      />

      {/* Dynamic Chromatic & Real Album-Art Refraction Backdrop for Liquid Glass */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        {currentTrack?.coverUrl && (
          <img
            key={currentTrack.coverUrl}
            src={currentTrack.coverUrl}
            alt=""
            className="absolute -inset-24 h-[calc(100%+12rem)] w-[calc(100%+12rem)] scale-110 object-cover opacity-[0.34] blur-[95px] saturate-[2.1] transition-opacity duration-1000"
          />
        )}
        <div
          className="ambient-blob absolute -top-36 -left-32 h-[580px] w-[580px] rounded-full opacity-45 blur-[130px] transition-colors duration-700"
          style={{ backgroundColor: 'var(--aura-primary)' }}
        />
        <div
          className="ambient-blob absolute right-[-160px] bottom-[-120px] h-[540px] w-[540px] rounded-full opacity-35 blur-[135px] transition-colors duration-700"
          style={{ backgroundColor: 'var(--aura-secondary)', animationDelay: '-6s' }}
        />
        <div
          className="absolute top-[36%] left-[44%] h-[380px] w-[380px] -translate-x-1/2 rounded-full opacity-25 blur-[120px] transition-colors duration-700"
          style={{ backgroundColor: 'var(--aura-accent)' }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#05060b]/45 via-[#05060b]/60 to-[#05060b]/82" />
      </div>

      {/* Neon G Materializing Splash */}
      {showSplash && <NeonSplash canSkip onComplete={() => setShowSplash(false)} />}

      {/* Compact Sticky Liquid Glass Header */}
      <header
        className={`sticky top-0 z-20 transition-all duration-300 ${
          isScrolled
            ? 'border-b border-white/15 bg-[#070912]/48 backdrop-blur-2xl saturate-150 shadow-[0_8px_32px_rgba(0,0,0,0.35)]'
            : 'bg-transparent'
        }`}
      >
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className="group flex shrink-0 items-center gap-2.5 whitespace-nowrap rounded-full pr-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50"
          >
            <GigaLogo size={32} className="transition-transform duration-300 group-hover:scale-105" />
            <span className="font-display flex items-baseline gap-1 text-[19px] tracking-tight">
              <span className="font-bold text-white">Giga</span>
              <span className="giga-text-gradient font-semibold">Music</span>
            </span>
          </button>

          <div className="flex shrink-0 items-center gap-2.5">
            {!isOnline && (
              <span className="flex items-center gap-1.5 rounded-full bg-amber-500/20 px-3 py-1 text-xs font-medium text-amber-200 ring-1 ring-amber-400/25">
                <WifiOff className="h-3.5 w-3.5" />
                <span>Offline</span>
              </span>
            )}
            <button
              type="button"
              onClick={() => setActiveTab('profile')}
              aria-label="Ir al perfil"
              className="liquid-glass-subtle flex min-h-[40px] items-center gap-2 whitespace-nowrap rounded-full pl-1 pr-3.5 text-xs font-medium text-white transition hover:bg-white/14"
            >
              <ProceduralAvatar
                name={user?.displayName || 'Invitado'}
                seed={user?.uid || 'auraglass-guest'}
                photoUrl={avatarUrl || user?.photoURL}
                size={28}
              />
              <span>{user ? user.displayName?.split(' ')[0] || 'Perfil' : 'Entrar'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main
        className={`relative z-10 mx-auto max-w-6xl px-4 pt-4 sm:px-6 ${
          activeTab === 'music' ? 'pb-32' : 'pb-44'
        }`}
      >
        {activeTab === 'home' && (
          <HomeView
            featuredTracks={featuredTracks}
            featuredGenre={featuredGenre}
            featuredLoading={featuredLoading}
            sourceLabel={sourceLabel}
            currentTrack={currentTrack}
            isPlaying={isPlaying}
            savedIds={savedIds}
            offlineMap={offlineMap}
            recentIds={recentIds}
            allTracks={allTracks}
            onChangeGenre={setFeaturedGenre}
            onRetryFeatured={() => void loadFeatured(featuredGenre)}
            onPlayTrack={(t) => void playTrack(t, true)}
            onPlayQueueFromTrack={(t, list) => void playTrack(t, true, list)}
            onQueueTrack={handleQueueTrack}
            onToggleSave={handleToggleSave}
            onDownload={(t) => void handleDownloadOffline(t)}
            onOpenSearch={() => setActiveTab('search')}
            onOpenImport={() => globalImportRef.current?.click()}
          />
        )}

        {activeTab === 'search' && (
          <SearchView
            currentTrack={currentTrack}
            isPlaying={isPlaying}
            savedIds={savedIds}
            offlineMap={offlineMap}
            offlineFallbackTracks={offlineFallbackTracks}
            isOnline={isOnline}
            onPlayTrack={(t, ctx) => void playTrack(t, true, ctx)}
            onQueueTrack={handleQueueTrack}
            onToggleSave={handleToggleSave}
            onDownload={(t) => void handleDownloadOffline(t)}
          />
        )}

        {activeTab === 'music' &&
          (currentTrack ? (
            <MusicView
              track={currentTrack}
              queue={queue}
              palette={palette}
              isPlaying={isPlaying}
              currentTimeSec={currentTimeSec}
              durationSec={durationSec}
              volume={volume}
              muted={muted}
              shuffle={shuffle}
              repeatMode={repeatMode}
              playbackRate={playbackRate}
              isSaved={savedIds.has(currentTrack.id)}
              offline={offlineMap[currentTrack.id] ?? { status: 'cloud', progress: 0 }}
              preferences={preferences}
              panel={playerPanel}
              karaokeFullscreen={karaokeFullscreen}
              sleepTimer={sleepTimer}
              lyricsLoading={lyricsLoading}
              onChangePanel={setPlayerPanel}
              onToggleKaraokeFullscreen={() => setKaraokeFullscreen((v) => !v)}
              onTogglePlay={() => void handleTogglePlay()}
              onPrev={handlePrev}
              onNext={handleNext}
              onSeek={(t) => {
                audioEngine.seek(t);
                setCurrentTimeSec(t);
              }}
              onChangeVolume={(v) => {
                setVolume(v);
                if (v > 0 && muted) setMuted(false);
              }}
              onToggleMute={() => setMuted((m) => !m)}
              onToggleShuffle={() => setShuffle((s) => !s)}
              onCycleRepeat={() =>
                setRepeatMode((r) => (r === 'off' ? 'all' : r === 'all' ? 'one' : 'off'))
              }
              onChangeSpeed={setPlaybackRate}
              onToggleSave={handleToggleSave}
              onDownload={(t) => void handleDownloadOffline(t)}
              onSelectTrackFromQueue={(t) => void playTrack(t, true)}
              onMoveQueueItem={handleMoveQueueItem}
              onRemoveQueueItem={handleRemoveQueueItem}
              onOpenEqualizer={() => setEqOpen(true)}
              onOpenShareCard={() => setShareOpen(true)}
              onUpdatePrefs={handleUpdatePrefs}
              onImportLrc={handleImportLrc}
            />
          ) : (
            <GlassSurface className="flex flex-col items-center justify-center rounded-[32px] p-12 text-center">
              <Disc3 className="h-12 w-12 text-slate-300/60" />
              <h2 className="font-display mt-4 text-2xl font-semibold text-white">
                Listo para sonar
              </h2>
              <p className="mt-2 max-w-md text-sm text-slate-300/80">
                Busca tu música oficial favorita o importa tus archivos MP3, M4A, WAV o FLAC para
                reproducir con ecualizador, espectro y letras sincronizadas.
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <button
                  type="button"
                  onClick={() => setActiveTab('search')}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-white px-5 text-sm font-semibold text-slate-950 shadow-lg transition hover:scale-[1.02]"
                >
                  <Search className="h-4 w-4" />
                  <span>Buscar música oficial</span>
                </button>
                <button
                  type="button"
                  onClick={() => globalImportRef.current?.click()}
                  className="liquid-glass-subtle inline-flex min-h-[44px] items-center gap-2 rounded-full px-5 text-sm font-medium text-white transition hover:bg-white/14"
                >
                  <Upload className="h-4 w-4" />
                  <span>Importar audio</span>
                </button>
              </div>
            </GlassSurface>
          ))}

        {activeTab === 'saved' && (
          <SavedView
            savedTracks={savedTracks}
            offlineRecords={offlineRecords}
            playlists={playlists}
            allTracks={allTracks}
            currentTrack={currentTrack}
            isPlaying={isPlaying}
            savedIds={savedIds}
            offlineMap={offlineMap}
            isAuthenticated={Boolean(user && user.emailVerified)}
            onPlayTrack={(t, list) => void playTrack(t, true, list)}
            onPlayAlbum={handlePlayAlbum}
            onQueueTrack={handleQueueTrack}
            onToggleSave={handleToggleSave}
            onDownload={(t) => void handleDownloadOffline(t)}
            onRemoveDownload={(id) => void handleRemoveDownload(id)}
            onClearAllDownloads={() => void handleClearAllDownloads()}
            onCreatePlaylist={handleCreatePlaylist}
            onDeletePlaylist={handleDeletePlaylist}
            onAddTrackToPlaylist={handleAddTrackToPlaylist}
            onRemoveTrackFromPlaylist={handleRemoveTrackFromPlaylist}
            onSharePlaylistHtml={handleSharePlaylistHtml}
            onImportFiles={(files) => void handleImportFiles(files)}
          />
        )}

        {activeTab === 'profile' && (
          <ProfileView
            user={user}
            authReady={authReady}
            preferences={preferences}
            stats={stats}
            savedCount={savedTracks.length}
            offlineCount={offlineRecords.length}
            isOnline={isOnline}
            avatarUrl={avatarUrl}
            onChangeAvatar={handleChangeAvatar}
            onRemoveAvatar={handleRemoveAvatar}
            onUpdatePrefs={handleUpdatePrefs}
          />
        )}
      </main>

      {/* Atmospheric bottom scrim behind floating Liquid Glass dock */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-20 h-40"
        style={{
          background:
            'linear-gradient(to top, rgba(5,6,11,0.92) 0%, rgba(5,6,11,0.58) 46%, rgba(5,6,11,0) 100%)',
        }}
      />

      {/* Persistent Liquid Glass Mini-Player (hidden on Music tab or when empty) */}
      {activeTab !== 'music' && currentTrack && (
        <MiniPlayer
          track={currentTrack}
          isPlaying={isPlaying}
          progressPct={progressPct}
          onTogglePlay={() => void handleTogglePlay()}
          onNext={handleNext}
          onOpenPlayer={() => setActiveTab('music')}
        />
      )}

      {/* Floating Liquid Glass Pill Navigation Bar */}
      <GlassNavBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        isScrolled={isScrolled}
        isPlaying={isPlaying}
      />

      {/* Modals */}
      <EqualizerModal
        open={eqOpen}
        onClose={() => setEqOpen(false)}
        preset={eqPreset}
        gains={eqGains}
        isPlaying={isPlaying}
        palette={palette}
        preferences={preferences}
        sleepTimer={sleepTimer}
        sleepRemainingSec={sleepRemainingSec}
        onSelectPreset={handleSelectEqPreset}
        onChangeGain={handleChangeEqGain}
        onUpdatePrefs={handleUpdatePrefs}
        onSelectSleepTimer={setSleepTimer}
      />

      {currentTrack && (
        <ShareCardModal
          open={shareOpen}
          onClose={() => setShareOpen(false)}
          track={currentTrack}
          palette={palette}
        />
      )}

      {/* Subtle Liquid Glass Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="liquid-glass-strong fixed top-20 left-1/2 z-50 max-w-[90vw] -translate-x-1/2 truncate whitespace-nowrap rounded-full px-5 py-2.5 text-xs font-medium text-white shadow-2xl"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
