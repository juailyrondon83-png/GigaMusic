import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy, Download, X } from 'lucide-react';
import { createSeededRandom } from '../audio/colorPalette';
import type { AudioPalette, Track } from '../types/music';

interface ShareCardModalProps {
  open: boolean;
  onClose: () => void;
  track: Track;
  palette: AudioPalette;
}

/** Generates a 100% procedural Liquid Glass Song Share Card on Canvas 2D (zero AI images) */
export const ShareCardModal: React.FC<ShareCardModalProps> = ({
  open,
  onClose,
  track,
  palette,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = 720;
    const h = 900;
    canvas.width = w;
    canvas.height = h;

    // Deep obsidian backdrop with chromatic aura
    ctx.fillStyle = '#06070c';
    ctx.fillRect(0, 0, w, h);

    const g1 = ctx.createRadialGradient(180, 180, 20, 180, 180, 560);
    g1.addColorStop(0, `${palette.primary}dd`);
    g1.addColorStop(0.55, `${palette.secondary}66`);
    g1.addColorStop(1, 'rgba(6,7,12,0)');
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, w, h);

    const g2 = ctx.createRadialGradient(560, 720, 20, 560, 720, 480);
    g2.addColorStop(0, `${palette.accent}bb`);
    g2.addColorStop(0.6, `${palette.primary}22`);
    g2.addColorStop(1, 'rgba(6,7,12,0)');
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, w, h);

    // Liquid glass inner card
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(56, 68, w - 112, h - 136, 44);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.stroke();
    ctx.restore();

    // Procedural cover square inside card
    const artX = 110;
    const artY = 128;
    const artS = w - 220;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(artX, artY, artS, artS, 32);
    ctx.clip();

    const ag = ctx.createLinearGradient(artX, artY, artX + artS, artY + artS);
    ag.addColorStop(0, palette.primary);
    ag.addColorStop(0.55, palette.secondary);
    ag.addColorStop(1, '#0b0e18');
    ctx.fillStyle = ag;
    ctx.fillRect(artX, artY, artS, artS);

    const rand = createSeededRandom(`${track.title}::${track.artist}`);
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(artX + artS / 2, artY + artS / 2, 110 + rand() * 55, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.beginPath();
    ctx.arc(artX + artS / 2, artY + artS / 2, 74, 0, Math.PI * 2);
    ctx.fill();

    // Waveform accent inside artwork
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    for (let i = 0; i < 18; i++) {
      const bw = 8;
      const bh = 28 + rand() * 110;
      const bx = artX + 76 + i * 20;
      const by = artY + artS - 54 - bh / 2;
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 4);
      ctx.fill();
    }
    ctx.restore();

    // Typography
    ctx.fillStyle = '#ffffff';
    ctx.font = '600 46px Outfit, system-ui, sans-serif';
    ctx.fillText(track.title.slice(0, 26), 110, 692);

    ctx.fillStyle = 'rgba(241,245,249,0.82)';
    ctx.font = '500 28px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(track.artist.slice(0, 32), 110, 738);

    ctx.fillStyle = 'rgba(226,232,240,0.62)';
    ctx.font = '400 20px "JetBrains Mono", monospace';
    ctx.fillText(`${track.album} · ${track.year}`.slice(0, 42), 110, 780);

    // Subtle wordmark
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.font = '600 20px Outfit, system-ui, sans-serif';
    ctx.fillText('Giga Music', 110, 814);
  }, [open, palette, track]);

  if (!open) return null;

  const handleDownloadPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = `giga-music-${track.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  const handleCopyText = async () => {
    const shareText = `Escuchando "${track.title}" de ${track.artist} en Giga Music`;
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Compartir tarjeta de canción"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        className="liquid-glass-strong w-full max-w-md rounded-3xl p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-white">
            Tarjeta para compartir
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar tarjeta"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-white/8 text-slate-200 hover:bg-white/16"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <canvas
          ref={canvasRef}
          className="w-full rounded-2xl border border-white/15 shadow-2xl"
        />

        <div className="mt-4 flex gap-2.5">
          <button
            type="button"
            onClick={handleDownloadPng}
            className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-full bg-white px-4 text-sm font-medium text-slate-950 transition hover:bg-slate-200"
          >
            <Download className="h-4 w-4" />
            <span>Descargar PNG</span>
          </button>
          <button
            type="button"
            onClick={handleCopyText}
            className="flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-white/10 px-4 text-sm font-medium text-white transition hover:bg-white/20"
          >
            {copied ? <Check className="h-4 w-4 text-lime-300" /> : <Copy className="h-4 w-4" />}
            <span>{copied ? 'Copiado' : 'Texto'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
