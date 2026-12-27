import type { SearchFilter, Track } from '../types/music';

const NOISE_PATTERNS = [
  /\bcover\b/i,
  /\breupload\b/i,
  /\bre-upload\b/i,
  /\bnightcore\b/i,
  /\bsped\s*up\b/i,
  /\bslowed\s*\+?\s*reverb\b/i,
  /\b8d\s*audio\b/i,
  /\bkaraoke\s*version\b/i,
  /\btribute\b/i,
  /\bfan\s*made\b/i,
  /\bchipmunk\b/i,
];

/** Score a track for search relevance, prioritizing official artist releases */
export function scoreTrackMatch(track: Track, rawQuery: string, filter: SearchFilter): number {
  const query = rawQuery.trim().toLowerCase();
  const title = track.title.toLowerCase();
  const artist = track.artist.toLowerCase();
  const album = track.album.toLowerCase();
  const genre = track.genre.toLowerCase();

  let score = 0;

  if (!query) {
    score = track.isOfficial ? 60 : 20;
    if (track.source === 'official' || track.source === 'local') score += 20;
  } else {
    if (title === query) score += 120;
    else if (title.startsWith(query)) score += 90;
    else if (title.includes(query)) score += 62;

    if (artist === query) score += 100;
    else if (artist.startsWith(query)) score += 74;
    else if (artist.includes(query)) score += 50;

    if (album.includes(query)) score += 32;
    if (genre.includes(query)) score += 22;
    if (track.moodTags?.some((tag) => tag.toLowerCase().includes(query))) score += 18;

    if (score === 0) return -1;
  }

  // Official prioritization: boost official releases, penalize obvious reuploads/covers unless requested
  const userWantsCover = NOISE_PATTERNS.some((p) => p.test(query));
  const looksNoisy = NOISE_PATTERNS.some((p) => p.test(title) || p.test(album));

  if (filter === 'full') {
    if (!track.isFullLength && !track.isLocalFile) return -1;
    score += 40;
  } else if (track.isFullLength || track.isLocalFile) {
    score += 18;
  }

  if (track.isOfficial) {
    score += filter === 'official' ? 55 : 28;
  } else if (filter === 'official') {
    return -1;
  }

  if (looksNoisy && !userWantsCover) {
    score -= 48;
  }

  return score;
}

/** Rank and deduplicate search results, keeping official versions ahead of duplicates */
export function rankSearchTracks(tracks: Track[], rawQuery: string, filter: SearchFilter): Track[] {
  const scored = tracks
    .map((track) => ({ track, score: scoreTrackMatch(track, rawQuery, filter) }))
    .filter((entry) => entry.score >= 0)
    .sort((a, b) => b.score - a.score || b.track.year - a.track.year);

  const seenKeys = new Set<string>();
  const deduped: Track[] = [];
  for (const { track } of scored) {
    const key = `${track.title.trim().toLowerCase()}::${track.artist.trim().toLowerCase()}`;
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);
    deduped.push(track);
  }
  return deduped;
}
