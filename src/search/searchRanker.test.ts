import test from 'node:test';
import assert from 'node:assert/strict';
import type { Track } from '../types/music';
import { rankSearchTracks } from './searchRanker';

const BASE: Track = {
  id: '1',
  title: 'Horizonte',
  artist: 'Valentina Soler',
  album: 'Refracciones',
  year: 2026,
  genre: 'Synthwave',
  durationSec: 180,
  source: 'official',
  isOfficial: true,
};

test('rankSearchTracks prioritizes official releases over unofficial covers/reuploads', () => {
  const tracks: Track[] = [
    {
      ...BASE,
      id: 'cover-1',
      title: 'Horizonte (Cover)',
      artist: 'Random Channel',
      isOfficial: false,
      source: 'itunes',
    },
    BASE,
    {
      ...BASE,
      id: 'reup-1',
      title: 'Horizonte sped up reupload',
      artist: 'Fan Edit',
      isOfficial: false,
      source: 'itunes',
    },
  ];

  const ranked = rankSearchTracks(tracks, 'Horizonte', 'all');
  assert.equal(ranked[0].id, '1');
});

test('official filter excludes unofficial tracks', () => {
  const tracks: Track[] = [
    BASE,
    { ...BASE, id: 'unofficial', title: 'Horizonte Live Bootleg', isOfficial: false },
  ];
  const filtered = rankSearchTracks(tracks, 'Horizonte', 'official');
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].id, '1');
});
