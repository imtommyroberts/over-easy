import type { Surface } from '../../engine/surface.ts';
import { double } from '../../engine/sprite.ts';
import { art } from './art.ts';
import type { SpriteId } from './art.ts';
import { style } from './style.ts';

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
const space = (): number => (style.capitals ? 7 : 2);

/** The sprite for a character, or null for a space. Anything there is no sprite for is a question mark. */
function glyph(given: string): Surface | null {
  const ch = style.capitals ? given.toUpperCase() : given;
  if (ch === ' ') return null;
  if (/^[A-Z]$/.test(ch)) return art(`Lettering/Capitals/${ch}` as SpriteId);
  if (/^[a-z]$/.test(ch)) return art(`Lettering/Small letters/${ch}` as SpriteId);
  if (/^[0-9]$/.test(ch)) return art(`Lettering/Numbers/${ch}` as SpriteId);
  return art(MARKS[ch] ?? 'Lettering/Marks/Question mark');
}

/** Is there a sprite for this character? */
export const drawable = (ch: string): boolean => /^[ A-Za-z0-9]$/.test(ch) || ch in MARKS;

export const LINE_HEIGHT = 11;

export function textWidth(text: string, scale = 1): number {
  let w = 0;
  for (const ch of text) w += (glyph(ch)?.w ?? space()) + 1;
  return Math.max(0, w - 1) * scale;
}

export interface TextOptions {
  scale?: 1 | 2;
  /** The width it should keep to, if that is less than what is left of the surface. */
  room?: number;
  /** Border colour, for text that sits straight on scenery. */
  edge?: number;
  align?: 'left' | 'center' | 'right';
}

/** Text that is too big for its place: so many pixels wide, or so many lines. */
export interface Tight {
  text: string;
  size: number;
  room: number;
  unit: 'pixels' | 'lines';
}
/** It is drawn all the same. The text editor listens in, so that it can say so before players see it. */
export const critic: { hear: ((t: Tight) => void) | null } = { hear: null };
export const measure = (text: string, size: number, room: number, unit: Tight['unit'] = 'pixels'): void => {
  if (size > room) critic.hear?.({ text, size, room, unit });
};

const grown = new WeakMap<Surface, Surface>();
/** A letter at twice the size, with its corners rounded so that its pixels are no bigger than anybody else's. */
const big = (g: Surface): Surface => {
  let b = grown.get(g);
  if (!b) grown.set(g, (b = double(g)));
  return b;
};

export function drawText(dst: Surface, text: string, x: number, y: number, c: number, opt: TextOptions = {}): void {
  const { scale = 1, edge, align = 'left' } = opt;
  const w = textWidth(text, scale);
  const [before, after] = [x + dst.ox, dst.w - x - dst.ox];
  measure(text, w, opt.room ?? (align === 'center' ? Math.min(before, after) * 2 : align === 'right' ? before : after));
  const left = Math.round(align === 'center' ? x - w / 2 : align === 'right' ? x - w : x);
  const pass = (dx: number, dy: number, colour: number): void => {
    let cx = left + dx;
    for (const ch of text) {
      const g = glyph(ch);
      // Letters that have been made taller grow upwards.
      if (g) dst.blit(scale > 1 ? big(g) : g, cx, y + dy + (TALL - g.h) * scale, { solid: colour });
      cx += ((g?.w ?? space()) + 1) * scale;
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
