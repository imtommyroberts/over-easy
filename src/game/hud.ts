import { drawText, textWidth } from '../engine/font.ts';
import { clamp, easeOut, lerp } from '../engine/math.ts';
import { BLACK, DIM, WHITE, YOLK } from '../engine/palette.ts';
import { sprite } from '../engine/sprite.ts';
import { CLEAR, outlined, Surface } from '../engine/surface.ts';
import type { Level } from './level/types.ts';
import { SECTION_SECONDS } from './tuning.ts';

export const clockText = (seconds: number): string => {
  const s = Math.ceil(seconds - 1e-6);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/** Three minutes, counting down. Turns yolk for the last thirty seconds. */
export function drawClock(s: Surface, viewW: number, seconds: number, running: boolean, t: number): void {
  const low = seconds <= 30;
  const beat = running && low ? Math.max(0, 1 - (1 - (seconds % 1)) * 4) : 0;
  const cx = Math.round(viewW / 2);
  const y = 6 + (beat > 0.5 ? 1 : 0);
  const c = low ? YOLK : WHITE;
  s.slab(cx - 25, y - 1, 50, 28, WHITE, 2);
  s.slab(cx - 24, y, 48, 26, BLACK, 2);
  // Blinks until you set off.
  if (running || t % 1 > 0.35 || seconds < SECTION_SECONDS) drawText(s, clockText(seconds), cx, y + 3, c, { scale: 2, align: 'center' });
  s.rect(cx - 19, y + 21, 38, 2, DIM);
  s.rect(cx - 19, y + 21, Math.round((38 * clamp(seconds, 0, SECTION_SECONDS)) / SECTION_SECONDS), 2, c);
}

/** How far up you are, as three stacked climbs and one small egg. */
export function drawRail(s: Surface, viewW: number, viewH: number, level: Level, eggY: number, section: number): void {
  const x = Math.round(viewW) - 11;
  const seg = 34;
  const gap = 4;
  const total = seg * 3 + gap * 2;
  const bottom = Math.round(viewH / 2 + total / 2);
  level.sections.forEach((sec, i) => {
    const y = bottom - i * (seg + gap) - seg;
    const u = clamp((sec.floor - eggY) / (sec.floor - sec.top), 0, 1);
    s.rect(x - 1, y - 1, 4, seg + 2, BLACK);
    s.rect(x, y, 2, seg, DIM);
    const done = i < section ? 1 : i === section ? u : 0;
    const h = Math.round(seg * done);
    s.rect(x, y + seg - h, 2, h, WHITE);
    if (i === section) {
      const my = Math.round(lerp(y + seg, y, u));
      s.rect(x - 2, my - 4, 6, 7, BLACK);
      s.rect(x - 3, my - 3, 8, 5, BLACK);
      s.rect(x - 1, my - 3, 4, 5, WHITE);
      s.rect(x - 2, my - 2, 6, 3, WHITE);
    }
  });
}

export function drawAreaName(s: Surface, viewW: number, name: string, index: number, age: number): void {
  const life = 3;
  if (age > life) return;
  const cx = Math.round(viewW / 2);
  const w = textWidth(name, 2);
  const open = Math.min(easeOut(clamp(age / 0.25, 0, 1)), clamp((life - age) / 0.15, 0, 1));
  const half = Math.round((w / 2 + 9) * open);
  if (half < 4) return;
  const y = 38;
  s.slab(cx - half - 1, y - 1, half * 2 + 2, 36, WHITE, 2);
  s.slab(cx - half, y, half * 2, 34, BLACK, 2);
  if (open < 1) return;
  drawText(s, `${index + 1} of 3`, cx, y + 4, YOLK, { align: 'center' });
  drawText(s, name.slice(0, Math.floor((age - 0.25) * 32)), cx - w / 2, y + 14, WHITE, { scale: 2 });
}

/** Fat rounded letters made by dragging a disc along a path, like piping icing. */
const STROKES: Record<string, number[][]> = {
  V: [[3, 3, 15, 30, 27, 3]],
  E: [[26, 3, 4, 3, 4, 30, 26, 30], [4, 16, 21, 16]],
  R: [[4, 30, 4, 3, 17, 3, 23, 5, 25, 10, 23, 15, 17, 17, 4, 17], [14, 17, 26, 30]],
  A: [[3, 30, 15, 3, 27, 30], [8, 22, 22, 22]],
  S: [[25, 6, 19, 3, 11, 3, 5, 6, 4, 11, 8, 15, 21, 18, 26, 22, 25, 27, 19, 30, 10, 30, 4, 27]],
  Y: [[3, 3, 15, 17, 27, 3], [15, 17, 15, 30]],
};

function letter(ch: string): Surface {
  const s = new Surface(40, 42).at(5, 5);
  for (const path of STROKES[ch]!) {
    for (let i = 0; i + 3 < path.length; i += 2) {
      const [ax, ay, bx, by] = [path[i]!, path[i + 1]!, path[i + 2]!, path[i + 3]!];
      const n = Math.ceil(Math.hypot(bx - ax, by - ay));
      for (let k = 0; k <= n; k++) s.disc(ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n, 4.4, WHITE);
    }
  }
  if (ch === 'A') s.poly([15, 11, 19, 19, 11, 19], CLEAR);
  return s;
}

/** The O is a fried egg. */
function friedEgg(): Surface {
  const s = new Surface(46, 44).at(7, 6);
  for (const [x, y, r] of [[15, 16, 14], [26, 10, 8], [27, 22, 9], [6, 24, 8], [5, 9, 7], [16, 29, 7]] as const) s.disc(x, y, r, WHITE);
  s.disc(16, 16, 8, YOLK);
  s.rect(11, 12, 2, 5, WHITE);
  s.rect(13, 10, 3, 2, WHITE);
  return s;
}

let logo: Surface | null = null;

export function titleLogo(): Surface {
  if (logo) return logo;
  const flat = new Surface(170, 92);
  const row = (word: string, y: number, x: number): void => {
    for (const ch of word) {
      const g = ch === 'O' ? friedEgg() : letter(ch);
      flat.blit(g, x, y - (ch === 'O' ? 1 : 0));
      x += ch === 'O' ? 41 : 36;
    }
  };
  row('OVER', 2, 4);
  row('EASY', 43, 12);
  const fat = outlined(outlined(flat, BLACK, true), BLACK);
  const out = new Surface(fat.w, fat.h + 3);
  out.blit(fat, 0, 3, { solid: BLACK });
  out.blit(fat, 0, 0);
  logo = out;
  return out;
}

/** The score, on a card whose bottom edge stays clear of `below`. */
export function drawCard(s: Surface, viewW: number, below: number, rows: readonly (readonly [string, string])[], title: string, foot: string, age: number): void {
  const w = 152;
  const h = 40 + rows.length * 13;
  const x = Math.round((viewW - w) / 2);
  const y = Math.max(5, Math.round(below - h));
  const open = clamp(age / 0.22, 0, 1);
  const hh = Math.max(4, Math.round(h * open));
  s.slab(x - 1, y - 1, w + 2, hh + 2, BLACK, 2);
  s.slab(x, y, w, hh, WHITE, 2);
  if (open < 1) return;
  drawText(s, title, x + w / 2, y + 9, BLACK, { scale: 2, align: 'center' });
  rows.forEach(([k, v], i) => {
    if (age < 0.4 + i * 0.18) return;
    drawText(s, k, x + 12, y + 32 + i * 13, BLACK);
    drawText(s, v, x + w - 12, y + 32 + i * 13, BLACK, { align: 'right' });
  });
  if (age > 0.6 + rows.length * 0.18 && age % 1 < 0.65) drawText(s, foot, x + w / 2, y + h + 6, WHITE, { align: 'center', edge: BLACK });
}

const ICONS = {
  pause: sprite(`
    ooo..ooo
    ooo..ooo
    ooo..ooo
    ooo..ooo
    ooo..ooo
    ooo..ooo
    ooo..ooo
    ooo..ooo
    ooo..ooo
    ooo..ooo`),
  resume: sprite(`
    oo......
    oooo....
    ooooo...
    ooooooo.
    oooooooo
    oooooooo
    ooooooo.
    ooooo...
    oooo....
    oo......`),
  loud: sprite(`
    ....oo...o..
    ...ooo....o.
    oooooo..o..o
    oooooo...o.o
    oooooo...o.o
    oooooo...o.o
    oooooo...o.o
    oooooo..o..o
    ...ooo....o.
    ....oo...o..`),
  muted: sprite(`
    ....oo......
    ...ooo......
    oooooo......
    oooooo.o...o
    oooooo..o.o.
    oooooo...o..
    oooooo..o.o.
    oooooo.o...o
    ...ooo......
    ....oo......`),
};

export type CornerButton = 'pause' | 'mute';

/** Size of a corner button, how far it sits from the edge, and the reach of each one's tap area. */
const BUTTON = 20;
const INSET = 7;
const REACH = 29;

/** Which top-right button a point in the view lands on. The areas are bigger than the pictures, for thumbs. */
export function cornerButtonAt(viewW: number, x: number, y: number, canPause: boolean): CornerButton | null {
  const slot = Math.floor((viewW - x) / REACH);
  if (y > REACH + 3) return null;
  return slot <= 0 ? 'mute' : slot === 1 && canPause ? 'pause' : null;
}

/** Sound in the corner, and beside it pause, which is only there while there is a climb to pause. */
export function drawCornerButtons(s: Surface, viewW: number, canPause: boolean, paused: boolean, muted: boolean): void {
  const button = (slot: number, icon: Surface): void => {
    const x = Math.round(viewW) - INSET - BUTTON - slot * (BUTTON + 6);
    s.slab(x - 1, INSET - 2, BUTTON + 2, BUTTON + 2, WHITE, 2);
    s.slab(x, INSET - 1, BUTTON, BUTTON, BLACK, 2);
    s.blit(icon, x + (BUTTON - icon.w) / 2, INSET - 1 + (BUTTON - icon.h) / 2);
  };
  button(0, muted ? ICONS.muted : ICONS.loud);
  if (canPause) button(1, paused ? ICONS.resume : ICONS.pause);
}

/** Left of this many pixels runs left; from here to the middle of the screen runs right. */
export const THUMB_SPLIT = 47;

/** Two arrows and a jump button. The areas that respond are far bigger than the pictures. */
export function drawThumbs(s: Surface, viewW: number, viewH: number, down: { left: boolean; right: boolean; jump: boolean }): void {
  const y = Math.round(viewH) - 44;
  const button = (x: number, on: boolean, glyph: string): void => {
    s.slab(x - 1, y - 1, 36, 34, BLACK, 4);
    s.slab(x, y, 34, 32, on ? YOLK : WHITE, 4);
    s.slab(x + 2, y + 2, 30, 28, BLACK, 3);
    drawText(s, glyph, x + 17, y + 9, on ? YOLK : WHITE, { scale: 2, align: 'center' });
  };
  button(10, down.left, '\u2190');
  button(50, down.right, '\u2192');
  button(Math.round(viewW) - 46, down.jump, '\u2191');
}
