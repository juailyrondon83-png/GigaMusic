import type { AudioPalette } from '../types/music';

/** Deterministic 32-bit FNV-1a hash for strings */
export function hashString(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** Convert HSL (h: 0-360, s: 0-100, l: 0-100) to hex string */
export function hslToHex(h: number, s: number, l: number): string {
  const hue = ((h % 360) + 360) % 360;
  const sat = Math.max(0, Math.min(100, s)) / 100;
  const light = Math.max(0, Math.min(100, l)) / 100;

  const c = (1 - Math.abs(2 * light - 1)) * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = light - c / 2;

  let r = 0;
  let g = 0;
  let b = 0;

  if (hue < 60) {
    r = c; g = x; b = 0;
  } else if (hue < 120) {
    r = x; g = c; b = 0;
  } else if (hue < 180) {
    r = 0; g = c; b = x;
  } else if (hue < 240) {
    r = 0; g = x; b = c;
  } else if (hue < 300) {
    r = x; g = 0; b = c;
  } else {
    r = c; g = 0; b = x;
  }

  const toHex = (v: number) => Math.round((v + m) * 255).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

/** Convert RGB (0..255) to HSL */
export function rgbToHsl(r: number, g: number, b: number): { h: number; s: number; l: number } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      default:
        h = (rn - gn) / d + 4;
        break;
    }
    h *= 60;
  }
  return { h: Math.round(h), s: Math.round(s * 100), l: Math.round(l * 100) };
}

/** Generate a rich, balanced chromatic palette deterministically from track title + artist */
export function buildProceduralPalette(title: string, artist: string): AudioPalette {
  const seed = hashString(`${title.trim().toLowerCase()}::${artist.trim().toLowerCase()}`);
  const huePrimary = seed % 360;
  const harmonicShift = 38 + ((seed >>> 8) % 58);
  const hueSecondary = (huePrimary + harmonicShift) % 360;
  const hueAccent = (huePrimary + 160 + ((seed >>> 16) % 45)) % 360;

  const primary = hslToHex(huePrimary, 82, 58);
  const secondary = hslToHex(hueSecondary, 74, 52);
  const accent = hslToHex(hueAccent, 88, 66);
  const deep = hslToHex(huePrimary, 48, 12);

  return {
    primary,
    secondary,
    accent,
    deep,
    glow: `${primary}66`,
    huePrimary,
    hueSecondary,
    hueAccent,
  };
}

/** Extract dominant & secondary chromatic palette from an external cover image URL (falls back to procedural) */
export async function extractPaletteFromCover(
  coverUrl: string | undefined,
  title: string,
  artist: string
): Promise<AudioPalette> {
  const fallback = buildProceduralPalette(title, artist);
  if (!coverUrl || typeof document === 'undefined') {
    return fallback;
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const timeout = window.setTimeout(() => resolve(fallback), 2500);

    img.onload = () => {
      window.clearTimeout(timeout);
      try {
        const canvas = document.createElement('canvas');
        const size = 24;
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(fallback);
        ctx.drawImage(img, 0, 0, size, size);
        const data = ctx.getImageData(0, 0, size, size).data;

        const buckets = new Map<number, { count: number; r: number; g: number; b: number; satSum: number }>();
        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const a = data[i + 3];
          if (a < 180) continue;
          const hsl = rgbToHsl(r, g, b);
          if (hsl.l < 12 || hsl.l > 92 || hsl.s < 16) continue;
          const bin = Math.floor(hsl.h / 24);
          const entry = buckets.get(bin) ?? { count: 0, r: 0, g: 0, b: 0, satSum: 0 };
          entry.count += 1;
          entry.r += r;
          entry.g += g;
          entry.b += b;
          entry.satSum += hsl.s;
          buckets.set(bin, entry);
        }

        const sorted = Array.from(buckets.values()).sort(
          (a, b) => b.count * (1 + b.satSum / (b.count * 100)) - a.count * (1 + a.satSum / (a.count * 100))
        );

        if (sorted.length === 0) return resolve(fallback);

        const p = sorted[0];
        const pHsl = rgbToHsl(p.r / p.count, p.g / p.count, p.b / p.count);
        const s = sorted[1];
        const sHsl = s ? rgbToHsl(s.r / s.count, s.g / s.count, s.b / s.count) : { h: (pHsl.h + 48) % 360, s: 72, l: 54 };

        const primary = hslToHex(pHsl.h, Math.max(58, Math.min(88, pHsl.s)), Math.max(50, Math.min(64, pHsl.l)));
        const secondary = hslToHex(sHsl.h, Math.max(52, Math.min(84, sHsl.s)), Math.max(46, Math.min(60, sHsl.l)));
        const accentHue = (pHsl.h + 155) % 360;
        const accent = hslToHex(accentHue, 82, 68);

        resolve({
          primary,
          secondary,
          accent,
          deep: hslToHex(pHsl.h, 46, 12),
          glow: `${primary}66`,
          huePrimary: pHsl.h,
          hueSecondary: sHsl.h,
          hueAccent: accentHue,
        });
      } catch {
        resolve(fallback);
      }
    };

    img.onerror = () => {
      window.clearTimeout(timeout);
      resolve(fallback);
    };

    img.src = coverUrl;
  });
}

/** Deterministic PRNG for procedural cover geometry */
export function createSeededRandom(seedInput: string): () => number {
  let state = hashString(seedInput) || 1;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return ((state >>> 0) % 100000) / 100000;
  };
}
