export type AppTab = 'home' | 'search' | 'music' | 'saved' | 'profile';

export type TrackSource = 'local' | 'itunes' | 'audius' | 'official';

export type DownloadStatus = 'cloud' | 'downloading' | 'offline' | 'error';

export type RepeatMode = 'off' | 'all' | 'one';

export type KaraokeFontSize = 'sm' | 'md' | 'lg';

export type EqualizerPresetId = 'flat' | 'bass' | 'vocal' | 'electronic' | 'custom';

export type MasteringMode = 'studio' | 'vocal' | 'bass' | 'spatial' | 'bypass';

export type SearchFilter = 'all' | 'full' | 'songs' | 'albums' | 'artists' | 'official';

export type SleepTimerOption = 'off' | 'end' | 15 | 30 | 45 | 60;

export interface AudioPalette {
  primary: string;
  secondary: string;
  accent: string;
  deep: string;
  glow: string;
  huePrimary: number;
  hueSecondary: number;
  hueAccent: number;
}

export interface SynthSpec {
  bpm: number;
  rootMidi: number;
  scaleIntervals: number[];
  progression: number[];
  style: 'synthwave' | 'ambient' | 'lofi' | 'electronic' | 'dream' | 'acoustic';
  warmth: number;
  energy: number;
}

export interface Track {
  id: string;
  title: string;
  artist: string;
  album: string;
  year: number;
  genre: string;
  durationSec: number;
  source: TrackSource;
  isOfficial: boolean;
  coverUrl?: string;
  previewUrl?: string;
  lrc?: string;
  plainLyrics?: string;
  translationLrc?: string;
  isLocalFile?: boolean;
  isFullLength?: boolean;
  audiusId?: string;
  moodTags?: string[];
  officialNote?: string;
}

export interface AlbumSummary {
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

export interface ArtistSummary {
  id: string;
  name: string;
  genre: string;
  trackCount: number;
  isOfficial: boolean;
  topTrackId: string;
  coverUrl?: string;
}

export interface Playlist {
  id: string;
  ownerId: string;
  name: string;
  description: string;
  accentHue: number;
  trackIds: string[];
  createdAt?: number;
  updatedAt?: number;
}

export interface LyricWord {
  timeSec: number;
  text: string;
  endTimeSec: number;
}

export interface LyricLine {
  timeSec: number;
  endTimeSec: number;
  text: string;
  translation?: string;
  words: LyricWord[];
}

export interface OfflineState {
  status: DownloadStatus;
  progress: number;
  bytes?: number;
  error?: string;
  downloadedAt?: number;
}

export interface OfflineRecord {
  trackId: string;
  track: Track;
  bytes: number;
  mimeType: string;
  lrc?: string;
  translationLrc?: string;
  downloadedAt: number;
}

export interface UserPreferences {
  dataSaver: boolean;
  crossfadeSec: number;
  normalizeVolume: boolean;
  karaokeFontSize: KaraokeFontSize;
  karaokeOffsetMs: number;
  showTranslations: boolean;
  reducedMotion: boolean;
  masteringMode?: MasteringMode;
}

export interface UserStats {
  listeningSeconds: number;
  streakDays: number;
  lastListenDate: string;
}

export interface EqPreset {
  id: EqualizerPresetId;
  label: string;
  gains: [number, number, number, number, number];
}
