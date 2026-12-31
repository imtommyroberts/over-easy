import { CLEAR } from '../../engine/surface.ts';
import type { Surface } from '../../engine/surface.ts';
import { art } from './art.ts';
import type { SpriteId } from './art.ts';

/**
 * A proportional pixel face: capitals seven high, lower case five, descenders two. Every letter is a
 * sprite nine rows high, and as wide as it needs to be.
 */
const MARKS: Record<string, SpriteId> = {
  '.': 'Lettering/Marks/Full stop', ',': 'Lettering/Marks/Comma', '!': 'Lettering/Marks/Exclamation mark', '?': 'Lettering/Marks/Question mark',
  "'": 'Lettering/Marks/Apostrophe', '"': 'Lettering/Marks/Speech mark', ':': 'Lettering/Marks/Colon', ';': 'Lettering/Marks/Semicolon',
  '-': 'Lettering/Marks/Hyphen', '+': 'Lettering/Marks/Plus', '/': 'Lettering/Marks/Slash', '&': 'Lettering/Marks/Ampersand',
  '(': 'Lettering/Marks/Open bracket', ')': 'Lettering/Marks/Close bracket', '%': 'Lettering/Marks/Percent',
  // Arrows, reachable from any string.
  '\u2190': 'Lettering/Marks/Arrow left', '\u2192': 'Lettering/Marks/Arrow right', '\u2191': 'Lettering/Marks/Arrow up', '\u2193': 'Lettering/Marks/Arrow down',
};

const TALL = 9;
const SPACE = 2;

/** The sprite for a character, or null for a space. Anything there is no sprite for is a question mark. */
function glyph(ch: string): Surface | null {
  if (ch === ' ') return null;
  if (/^[A-Z]$/.test(ch)) return art(`Lettering/Capitals/${ch}` as SpriteId);
  if (/^[a-z]$/.test(ch)) return art(`Lettering/Small letters/${ch}` as SpriteId);
  if (/^[0-9]$/.test(ch)) return art(`Lettering/Numbers/${ch}` as SpriteId);
  return art(MARKS[ch] ?? 'Lettering/Marks/Question mark');
}

export const LINE_HEIGHT = 11;

export function textWidth(text: string, scale = 1): number {
  let w = 0;
  for (const ch of text) w += (glyph(ch)?.w ?? SPACE) + 1;
  return Math.max(0, w - 1) * scale;
}

export interface TextOptions {
  scale?: number;
  /** Border colour, for text that sits straight on scenery. */
  edge?: number;
  align?: 'left' | 'center' | 'right';
}

export function drawText(dst: Surface, text: string, x: number, y: number, c: number, opt: TextOptions = {}): void {
  const { scale = 1, edge, align = 'left' } = opt;
  const w = textWidth(text, scale);
  const left = Math.round(align === 'center' ? x - w / 2 : align === 'right' ? x - w : x);
  const pass = (dx: number, dy: number, colour: number): void => {
    let cx = left + dx;
    for (const ch of text) {
      const g = glyph(ch);
      // Letters that have been made taller grow upwards.
      if (g) for (let j = 0; j < g.h; j++)
        for (let i = 0; i < g.w; i++)
          if (g.data[j * g.w + i] !== CLEAR) dst.rect(cx + i * scale, y + dy + (j + TALL - g.h) * scale, scale, scale, colour);
      cx += ((g?.w ?? SPACE) + 1) * scale;
    }
  };
  if (edge !== undefined) {
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (dx || dy) pass(dx, dy, edge);
  }
  pass(0, 0, c);
}

/** Greedy word wrap to a pixel width. "\n" forces a break. */
export function wrapText(text: string, width: number): string[] {
  const lines: string[] = [];
  for (const para of text.split('\n')) {
    let line = '';
    for (const word of para.split(' ')) {
      const next = line ? `${line} ${word}` : word;
      if (line && textWidth(next) > width) {
        lines.push(line);
        line = word;
      } else line = next;
    }
    lines.push(line);
  }
  return lines;
}
