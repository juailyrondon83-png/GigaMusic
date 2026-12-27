import type { LyricLine, LyricWord } from '../types/music';

const LINE_TIME_RE = /\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]/g;
const WORD_TIME_RE = /<(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?>([^<]*)/g;

function toSeconds(minStr: string, secStr: string, fracStr?: string): number {
  const min = Number(minStr);
  const sec = Number(secStr);
  const frac = fracStr ? Number(fracStr.padEnd(3, '0')) / 1000 : 0;
  return min * 60 + sec + frac;
}

/** Parse optional translation map keyed by rounded tenth-second timestamp */
function parseTranslationMap(translationLrc?: string): Map<number, string> {
  const map = new Map<number, string>();
  if (!translationLrc) return map;
  for (const rawLine of translationLrc.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    LINE_TIME_RE.lastIndex = 0;
    const match = LINE_TIME_RE.exec(line);
    if (!match) continue;
    const time = toSeconds(match[1], match[2], match[3]);
    const text = line.replace(LINE_TIME_RE, '').trim();
    if (text) {
      map.set(Math.round(time * 2), text);
    }
  }
  return map;
}

/** Build even word timing across a line when explicit inline word tags aren't present */
function buildSyntheticWords(text: string, startSec: number, endSec: number): LyricWord[] {
  const tokens = text.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return [];
  const totalDur = Math.max(0.4, endSec - startSec);
  const charTotal = tokens.reduce((acc, t) => acc + t.length, 0) || tokens.length;

  let cursor = startSec;
  return tokens.map((token) => {
    const slice = (token.length / charTotal) * totalDur;
    const word: LyricWord = {
      text: token,
      timeSec: cursor,
      endTimeSec: cursor + slice,
    };
    cursor += slice;
    return word;
  });
}

/** Parse LRC (line or inline word timestamps) into sorted LyricLine entries */
export function parseLrc(lrc: string | undefined, totalDurationSec = 180, translationLrc?: string): LyricLine[] {
  if (!lrc || !lrc.trim()) return [];
  const translations = parseTranslationMap(translationLrc);
  const lines: Array<{ timeSec: number; text: string; words: LyricWord[]; hasInlineWords: boolean }> = [];

  for (const rawLine of lrc.split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;
    // Skip metadata tags like [ar:...], [ti:...], [al:...]
    if (/^\[[a-zA-Z]+:.*\]$/.test(trimmed)) continue;

    LINE_TIME_RE.lastIndex = 0;
    const lineMatches = [...trimmed.matchAll(LINE_TIME_RE)];
    if (lineMatches.length === 0) continue;

    const content = trimmed.replace(LINE_TIME_RE, '').trim();
    if (!content) continue;

    WORD_TIME_RE.lastIndex = 0;
    const inlineMatches = [...content.matchAll(WORD_TIME_RE)];

    if (inlineMatches.length > 0) {
      const wordsRaw = inlineMatches
        .map((m) => ({
          timeSec: toSeconds(m[1], m[2], m[3]),
          text: m[4].trim(),
        }))
        .filter((w) => w.text.length > 0);

      const cleanText = wordsRaw.map((w) => w.text).join(' ');
      const words: LyricWord[] = wordsRaw.map((w, idx) => ({
        timeSec: w.timeSec,
        text: w.text,
        endTimeSec: idx + 1 < wordsRaw.length ? wordsRaw[idx + 1].timeSec : w.timeSec + 0.65,
      }));

      for (const lm of lineMatches) {
        lines.push({
          timeSec: toSeconds(lm[1], lm[2], lm[3]),
          text: cleanText,
          words,
          hasInlineWords: true,
        });
      }
    } else {
      for (const lm of lineMatches) {
        lines.push({
          timeSec: toSeconds(lm[1], lm[2], lm[3]),
          text: content,
          words: [],
          hasInlineWords: false,
        });
      }
    }
  }

  lines.sort((a, b) => a.timeSec - b.timeSec);

  return lines.map((line, index) => {
    const nextStart = index + 1 < lines.length ? lines[index + 1].timeSec : Math.max(totalDurationSec, line.timeSec + 4);
    const endTimeSec = Math.max(line.timeSec + 0.8, nextStart);
    const words = line.hasInlineWords ? line.words.map((w, wi) => ({
      ...w,
      endTimeSec: wi + 1 < line.words.length ? w.endTimeSec : endTimeSec,
    })) : buildSyntheticWords(line.text, line.timeSec, endTimeSec);

    const trKey = Math.round(line.timeSec * 2);
    const translation = translations.get(trKey) ?? translations.get(trKey - 1) ?? translations.get(trKey + 1);

    return {
      timeSec: line.timeSec,
      endTimeSec,
      text: line.text,
      translation,
      words,
    };
  });
}

/** Find active lyric line index and normalized 0..1 progress taking offsetMs into account */
export function getActiveLyricState(
  lines: LyricLine[],
  currentTimeSec: number,
  offsetMs = 0
): { activeIndex: number; lineProgress: number; adjustedTimeSec: number } {
  const adjustedTimeSec = currentTimeSec + offsetMs / 1000;
  if (lines.length === 0) {
    return { activeIndex: -1, lineProgress: 0, adjustedTimeSec };
  }

  let activeIndex = -1;
  for (let i = 0; i < lines.length; i++) {
    if (adjustedTimeSec >= lines[i].timeSec) {
      activeIndex = i;
    } else {
      break;
    }
  }

  if (activeIndex < 0) {
    return { activeIndex: -1, lineProgress: 0, adjustedTimeSec };
  }

  const active = lines[activeIndex];
  const span = Math.max(0.25, active.endTimeSec - active.timeSec);
  const lineProgress = Math.max(0, Math.min(1, (adjustedTimeSec - active.timeSec) / span));
  return { activeIndex, lineProgress, adjustedTimeSec };
}

/** Compute 0..1 fill ratio for an individual word */
export function getWordFillProgress(word: LyricWord, adjustedTimeSec: number): number {
  if (adjustedTimeSec <= word.timeSec) return 0;
  if (adjustedTimeSec >= word.endTimeSec) return 1;
  return Math.max(0, Math.min(1, (adjustedTimeSec - word.timeSec) / Math.max(0.08, word.endTimeSec - word.timeSec)));
}
