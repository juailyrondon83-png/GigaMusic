import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildShareablePlaylistHtml,
  escapeHtml,
  playlistSlug,
  safeAvatarUrl,
  safeHttpUrl,
} from './playlistExporter.ts';

test('escapeHtml neutralizes HTML injection characters', () => {
  const escaped = escapeHtml(`<script>alert("xss")</script> & 'test'`);
  assert.equal(
    escaped,
    '&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt; &amp; &#39;test&#39;'
  );
});

test('safeHttpUrl allows only http/https and rejects javascript/data URLs', () => {
  assert.equal(safeHttpUrl('https://gigamusic.app/play'), 'https://gigamusic.app/play');
  assert.equal(safeHttpUrl('javascript:alert(1)'), '');
  assert.equal(safeHttpUrl('data:text/html,<script>alert(1)</script>'), '');
});

test('safeAvatarUrl accepts raster base64 data images and rejects svg/html data urls', () => {
  assert.equal(safeAvatarUrl('data:image/webp;base64,AAAA'), 'data:image/webp;base64,AAAA');
  assert.equal(safeAvatarUrl('data:image/svg+xml;base64,AAAA'), '');
  assert.equal(safeAvatarUrl('javascript:alert(1)'), '');
});

test('playlistSlug normalizes accents and symbols cleanly', () => {
  assert.equal(playlistSlug('Música Épica 2026!'), 'musica-epica-2026');
});

test('buildShareablePlaylistHtml embeds escaped track info, covers, and Giga Music invite CTA', () => {
  const html = buildShareablePlaylistHtml({
    playlist: {
      id: 'pl-1',
      ownerId: 'u1',
      name: 'Noche <VIP>',
      description: 'Top vibes',
      accentHue: 220,
      trackIds: ['t1'],
    },
    tracks: [
      {
        id: 't1',
        title: 'Star Hunter',
        artist: 'Blythely',
        album: 'Single',
        year: 2025,
        genre: 'Electronic',
        durationSec: 292,
        source: 'audius',
        isOfficial: true,
        isFullLength: true,
        coverUrl: 'https://example.com/cover.jpg',
        previewUrl: '/api/music/audius-stream/93v00',
      },
    ],
    creatorName: 'Santiago',
    appUrl: 'https://giga.example.com',
  });

  assert.match(html, /Noche &lt;VIP&gt;/);
  assert.doesNotMatch(html, /Noche <VIP>/);
  assert.match(html, /https:\/\/example\.com\/cover\.jpg/);
  assert.match(html, /https:\/\/giga\.example\.com\/api\/music\/audius-stream\/93v00/);
  assert.match(html, /Completa/);
  assert.match(html, /Ir a Giga Music ahora/);
});
