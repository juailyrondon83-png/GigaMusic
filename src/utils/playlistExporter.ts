import { formatTime } from '../offline/offlineUtils';
import type { Playlist, Track } from '../types/music';

/** Escape untrusted text strictly for safe inclusion in HTML text & attribute contexts */
export function escapeHtml(input: string): string {
  return String(input)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Allow only http(s) URLs (prevents javascript:, data:text/html, vbscript: XSS) */
export function safeHttpUrl(raw?: string | null): string {
  if (!raw) return '';
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
    return parsed.href;
  } catch {
    return '';
  }
}

/** Allow only http(s) or raster data:image/ URLs for embedded avatar */
export function safeAvatarUrl(raw?: string | null): string {
  if (!raw) return '';
  if (/^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(raw)) {
    return raw;
  }
  return safeHttpUrl(raw);
}

/** Build a clean slug for downloaded HTML playlist filename */
export function playlistSlug(name: string): string {
  const s = name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return s || 'playlist';
}

export interface PlaylistExportOptions {
  playlist: Playlist;
  tracks: Track[];
  creatorName: string;
  creatorAvatarUrl?: string | null;
  appUrl: string;
}

/** Generate a standalone, self-contained, XSS-safe Liquid Glass HTML playlist file */
export function buildShareablePlaylistHtml(opts: PlaylistExportOptions): string {
  const { playlist, tracks, creatorName, creatorAvatarUrl, appUrl } = opts;
  const safeAppUrl = safeHttpUrl(appUrl) || 'https://gigamusic.app';
  const safeName = escapeHtml(playlist.name);
  const safeDesc = escapeHtml(playlist.description || 'Colección curada en Giga Music');
  const safeCreator = escapeHtml(creatorName || 'Oyente Giga Music');
  const avatar = safeAvatarUrl(creatorAvatarUrl);

  const totalSec = tracks.reduce((acc, t) => acc + (Number.isFinite(t.durationSec) ? t.durationSec : 0), 0);
  const mins = Math.floor(totalSec / 60);
  const hue = Number.isFinite(playlist.accentHue) ? Math.round(((playlist.accentHue % 360) + 360) % 360) : 210;
  const hue2 = (hue + 56) % 360;

  const trackCards = tracks
    .map((track, idx) => {
      const title = escapeHtml(track.title);
      const artist = escapeHtml(track.artist);
      const album = escapeHtml(track.album || 'Sencillo');
      const dur = escapeHtml(formatTime(track.durationSec));
      const cover = safeHttpUrl(track.coverUrl);

      let audioSrc = '';
      if (track.previewUrl) {
        if (track.previewUrl.startsWith('/api/')) {
          audioSrc = safeHttpUrl(`${safeAppUrl.replace(/\/+$/, '')}${track.previewUrl}`);
        } else if (track.previewUrl.startsWith('http://') || track.previewUrl.startsWith('https://')) {
          audioSrc = safeHttpUrl(track.previewUrl);
        }
      }

      const ytSearch = safeHttpUrl(
        `https://music.youtube.com/search?q=${encodeURIComponent(`${track.title} ${track.artist}`)}`
      );
      const badge = track.isFullLength || track.isLocalFile
        ? '<span class="badge badge-full">Completa</span>'
        : '<span class="badge badge-prev">Preview 30s</span>';

      const artHtml = cover
        ? `<img src="${escapeHtml(cover)}" alt="Portada de ${title}" class="cover" loading="lazy" />`
        : `<div class="cover cover-fallback">${escapeHtml((track.title[0] || 'G').toUpperCase())}</div>`;

      const audioHtml = audioSrc
        ? `<audio controls preload="none" src="${escapeHtml(audioSrc)}" class="player"></audio>`
        : '<p class="no-audio">Archivo local (importa el audio en Giga Music para escucharlo)</p>';

      return `
      <article class="track-card">
        <div class="track-top">
          <span class="track-num">${idx + 1}</span>
          ${artHtml}
          <div class="track-meta">
            <h3>${title}</h3>
            <p class="artist">${artist} · ${album}</p>
            <div class="meta-row">
              <span class="dur">${dur}</span>
              ${badge}
              <a class="yt-link" href="${escapeHtml(ytSearch)}" target="_blank" rel="noopener noreferrer">Escuchar completa ↗</a>
            </div>
          </div>
        </div>
        ${audioHtml}
      </article>`;
    })
    .join('\n');

  const creatorAvatarHtml = avatar
    ? `<img src="${escapeHtml(avatar)}" alt="Avatar de ${safeCreator}" class="creator-avatar" />`
    : `<div class="creator-avatar creator-initials">${escapeHtml((creatorName.trim()[0] || 'G').toUpperCase())}</div>`;

  return `<!doctype html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeName} — Playlist en Giga Music</title>
  <style>
    :root {
      color-scheme: dark;
      --h1: ${hue};
      --h2: ${hue2};
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      min-height: 100vh;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, sans-serif;
      background: #05060b;
      color: #f8fafc;
      overflow-x: hidden;
      padding: 28px 16px 64px;
    }
    .bg-glow {
      position: fixed; inset: 0; z-index: 0; pointer-events: none; overflow: hidden;
    }
    .blob {
      position: absolute; border-radius: 9999px; filter: blur(120px); opacity: 0.42;
    }
    .blob-a { width: 520px; height: 520px; top: -140px; left: -120px; background: hsl(var(--h1), 85%, 56%); }
    .blob-b { width: 520px; height: 520px; bottom: -160px; right: -120px; background: hsl(var(--h2), 82%, 56%); }
    .wrap { position: relative; z-index: 1; max-width: 820px; margin: 0 auto; }
    .brand {
      display: flex; align-items: center; justify-content: space-between; gap: 12px;
      margin-bottom: 24px;
    }
    .brand-left { display: flex; align-items: center; gap: 10px; font-weight: 700; font-size: 18px; letter-spacing: -0.02em; }
    .brand-grad {
      background: linear-gradient(110deg, #00f5ff, #a78bfa, #ff4fa3, #c4ff4d);
      -webkit-background-clip: text; background-clip: text; color: transparent;
    }
    .glass {
      position: relative;
      background: linear-gradient(145deg, rgba(255,255,255,0.14), rgba(255,255,255,0.05) 55%, rgba(255,255,255,0.09));
      backdrop-filter: blur(30px) saturate(190%);
      -webkit-backdrop-filter: blur(30px) saturate(190%);
      border: 1px solid rgba(255,255,255,0.22);
      box-shadow: inset 0 1px 0 rgba(255,255,255,0.4), 0 24px 56px -18px rgba(0,0,0,0.72);
    }
    .hero { border-radius: 30px; padding: 28px; margin-bottom: 22px; }
    .hero h1 { font-size: clamp(28px, 5vw, 42px); letter-spacing: -0.03em; margin: 12px 0 8px; }
    .hero p.desc { color: rgba(226,232,240,0.86); font-size: 15px; line-height: 1.5; max-width: 580px; }
    .creator {
      display: inline-flex; align-items: center; gap: 10px; margin-top: 16px;
      padding: 6px 14px 6px 6px; border-radius: 9999px;
      background: rgba(255,255,255,0.08); border: 1px solid rgba(255,255,255,0.16);
      font-size: 13px; color: #e2e8f0;
    }
    .creator-avatar { width: 28px; height: 28px; border-radius: 9999px; object-fit: cover; }
    .creator-initials {
      display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 12px;
      background: linear-gradient(135deg, #00f5ff, #8b5cf6);
    }
    .stats { margin-top: 14px; font-size: 12px; color: rgba(203,213,225,0.78); }
    .cta-btn {
      display: inline-flex; align-items: center; gap: 8px; margin-top: 20px;
      padding: 12px 24px; border-radius: 9999px; background: #fff; color: #05060b;
      font-weight: 700; font-size: 14px; text-decoration: none;
      box-shadow: 0 12px 28px -6px rgba(255,255,255,0.3);
      transition: transform 0.16s ease;
    }
    .cta-btn:hover { transform: translateY(-1px) scale(1.02); }
    .tracks { display: grid; gap: 14px; }
    .track-card {
      border-radius: 22px; padding: 14px;
      background: rgba(255,255,255,0.055);
      border: 1px solid rgba(255,255,255,0.14);
      backdrop-filter: blur(22px);
    }
    .track-top { display: flex; align-items: center; gap: 14px; }
    .track-num { width: 22px; text-align: center; font-size: 12px; color: rgba(203,213,225,0.6); font-variant-numeric: tabular-nums; }
    .cover { width: 64px; height: 64px; border-radius: 14px; object-fit: cover; flex-shrink: 0; border: 1px solid rgba(255,255,255,0.2); }
    .cover-fallback {
      display: flex; align-items: center; justify-content: center; font-size: 24px; font-weight: 700;
      background: linear-gradient(135deg, hsl(var(--h1),75%,45%), hsl(var(--h2),75%,40%));
    }
    .track-meta { min-width: 0; flex: 1; }
    .track-meta h3 { font-size: 16px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .artist { font-size: 13px; color: rgba(203,213,225,0.82); margin-top: 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .meta-row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 6px; font-size: 11px; }
    .dur { font-variant-numeric: tabular-nums; color: rgba(226,232,240,0.75); }
    .badge { padding: 2px 8px; border-radius: 9999px; font-weight: 600; font-size: 10px; }
    .badge-full { background: rgba(163,255,18,0.18); color: #d9f99d; border: 1px solid rgba(163,255,18,0.35); }
    .badge-prev { background: rgba(251,191,36,0.16); color: #fde68a; border: 1px solid rgba(251,191,36,0.35); }
    .yt-link { color: #67e8f9; text-decoration: none; font-weight: 500; }
    .yt-link:hover { text-decoration: underline; }
    .player { width: 100%; height: 36px; margin-top: 12px; border-radius: 9999px; filter: contrast(1.05); }
    .no-audio { margin-top: 10px; font-size: 12px; color: rgba(203,213,225,0.62); }
    .footer-invite {
      margin-top: 28px; border-radius: 26px; padding: 24px; text-align: center;
    }
    .footer-invite h2 { font-size: 20px; margin-bottom: 6px; }
    .footer-invite p { font-size: 14px; color: rgba(226,232,240,0.78); max-width: 480px; margin: 0 auto; }
  </style>
</head>
<body>
  <div class="bg-glow" aria-hidden="true">
    <div class="blob blob-a"></div>
    <div class="blob blob-b"></div>
  </div>
  <main class="wrap">
    <header class="brand">
      <div class="brand-left">
        <svg width="34" height="34" viewBox="0 0 96 96" fill="none" aria-hidden="true">
          <defs>
            <linearGradient id="gp" x1="16" y1="14" x2="82" y2="82" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stop-color="#00f5ff"/>
              <stop offset="35%" stop-color="#3b82f6"/>
              <stop offset="68%" stop-color="#a855f7"/>
              <stop offset="100%" stop-color="#ff2e93"/>
            </linearGradient>
          </defs>
          <rect width="96" height="96" rx="24" fill="#0d1122" stroke="rgba(255,255,255,0.35)" stroke-width="2"/>
          <path d="M66.5 30.5C61.6 24.8 55 22 47.6 22C32.8 22 21.5 33.6 21.5 48C21.5 62.4 32.8 74 48 74C62.8 74 74 63.4 74 48.2V45.8H49.5" stroke="url(#gp)" stroke-width="9.5" stroke-linecap="round" stroke-linejoin="round"/>
          <rect x="36.5" y="43.5" width="3.2" height="9" rx="1.6" fill="#00f5ff"/>
          <rect x="42.2" y="38.5" width="3.2" height="19" rx="1.6" fill="#ffffff"/>
          <rect x="47.9" y="41.5" width="3.2" height="13" rx="1.6" fill="#ff2e93"/>
        </svg>
        <span>Giga <span class="brand-grad">Music</span></span>
      </div>
      <a class="cta-btn" style="margin-top:0;padding:8px 16px;font-size:12px" href="${escapeHtml(safeAppUrl)}" target="_blank" rel="noopener noreferrer">Abrir app ↗</a>
    </header>

    <section class="glass hero">
      <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.18em;color:#67e8f9;font-weight:700">Playlist compartida</div>
      <h1>${safeName}</h1>
      <p class="desc">${safeDesc}</p>
      <div class="creator">
        ${creatorAvatarHtml}
        <span>Creada por <strong>${safeCreator}</strong></span>
      </div>
      <div class="stats">${tracks.length} ${tracks.length === 1 ? 'canción' : 'canciones'} · ${mins} min aprox.</div>
      <a class="cta-btn" href="${escapeHtml(safeAppUrl)}" target="_blank" rel="noopener noreferrer">▶ Escuchar en Giga Music</a>
    </section>

    <section class="tracks">
      ${trackCards || '<div class="track-card"><p class="artist">Esta playlist aún no tiene canciones.</p></div>'}
    </section>

    <section class="glass footer-invite">
      <h2>¿Te gustó esta playlist?</h2>
      <p>Abre <strong>Giga Music</strong> para disfrutarla con sonido Masterizado HD, realce vocal, karaoke sincronizado, estética Liquid Glass y descargas offline.</p>
      <a class="cta-btn" href="${escapeHtml(safeAppUrl)}" target="_blank" rel="noopener noreferrer">Ir a Giga Music ahora</a>
    </section>
  </main>
</body>
</html>`;
}

/** Trigger browser download of a shareable HTML playlist file */
export function downloadPlaylistHtmlFile(opts: PlaylistExportOptions): string {
  const html = buildShareablePlaylistHtml(opts);
  const filename = `giga-music-${playlistSlug(opts.playlist.name)}.html`;
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return filename;
}
