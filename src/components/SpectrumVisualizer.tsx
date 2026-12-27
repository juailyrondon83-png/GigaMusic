import React, { useEffect, useRef } from 'react';
import { audioEngine } from '../audio/audioEngine';
import type { AudioPalette } from '../types/music';

interface SpectrumVisualizerProps {
  isPlaying: boolean;
  palette: AudioPalette;
  height?: number;
  bars?: number;
  reducedMotion?: boolean;
  className?: string;
}

/** Zero-rerender Canvas 2D audio frequency spectrum visualizer tinted by the active cover palette */
export const SpectrumVisualizer: React.FC<SpectrumVisualizerProps> = ({
  isPlaying,
  palette,
  height = 84,
  bars = 36,
  reducedMotion = false,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const propsRef = useRef({ isPlaying, palette, bars, reducedMotion });
  propsRef.current = { isPlaying, palette, bars, reducedMotion };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let phase = 0;
    const smooth = new Float32Array(bars);

    const draw = () => {
      const { isPlaying: playing, palette: pal, bars: barCount, reducedMotion: rm } = propsRef.current;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const cssW = canvas.clientWidth || 320;
      const cssH = canvas.clientHeight || height;

      if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
        canvas.width = Math.round(cssW * dpr);
        canvas.height = Math.round(cssH * dpr);
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, cssW, cssH);

      phase += rm ? 0 : 0.028;
      const spectrum = audioEngine.getSpectrumData(playing && !rm, phase);
      const gap = 4;
      const barW = Math.max(2, (cssW - gap * (barCount - 1)) / barCount);

      const grad = ctx.createLinearGradient(0, cssH, cssW, 0);
      grad.addColorStop(0, pal.primary);
      grad.addColorStop(0.55, pal.secondary);
      grad.addColorStop(1, pal.accent);

      ctx.fillStyle = grad;

      for (let i = 0; i < barCount; i++) {
        const srcIdx = Math.min(spectrum.length - 1, Math.floor((i / barCount) * spectrum.length * 0.8));
        const rawVal = spectrum[srcIdx] / 255;
        const arch = Math.sin((i / Math.max(1, barCount - 1)) * Math.PI);
        const idleTarget = 0.14 + arch * (0.3 + 0.1 * Math.sin(phase * 1.4 + i * 0.42));
        const target = playing ? Math.max(0.14, rawVal) : idleTarget;
        smooth[i] += (target - smooth[i]) * (rm ? 0.4 : 0.22);

        const h = Math.max(5, smooth[i] * (cssH - 10));
        const x = i * (barW + gap);
        const y = (cssH - h) / 2;
        const r = Math.min(barW / 2, h / 2);

        ctx.globalAlpha = playing ? 0.92 : 0.62;
        ctx.beginPath();
        ctx.roundRect(x, y, barW, h, r);
        ctx.fill();
      }

      ctx.restore();
      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(rafId);
  }, [bars, height]);

  return (
    <canvas
      ref={canvasRef}
      data-testid="spectrum-canvas"
      style={{ height }}
      className={`w-full ${className}`}
      aria-label="Visualizador de espectro de audio"
    />
  );
};
