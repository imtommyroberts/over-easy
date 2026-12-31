import { BLACK, DIM, FAR, FILL, LINE, MID, WHITE, YOLK } from './palette.ts';
import { CLEAR, Surface } from './surface.ts';

/** The letters sprites are written in. */
export const INK: Record<string, number> = {
  '.': CLEAR,
  ' ': CLEAR,
  '#': BLACK,
  o: WHITE,
  y: YOLK,
  L: LINE,
  F: FILL,
  m: MID,
  d: DIM,
  f: FAR,
};

/** Turn rows of text into a surface. `.` clear, `#` black, `o` white, `y` yolk. */
export function sprite(art: string): Surface {
  const rows = art.split('\n').filter((r) => r.trim().length > 0);
  const pad = Math.min(...rows.map((r) => r.length - r.trimStart().length));
  const body = rows.map((r) => r.slice(pad).trimEnd());
  const s = new Surface(Math.max(...body.map((r) => r.length)), body.length);
  body.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) s.data[y * s.w + x] = INK[row[x]!] ?? CLEAR;
  });
  return s;
}

/** Double a picture's size, rounding off the stair steps. */
function double(a: Surface): Surface {
  const s = new Surface(a.w * 2, a.h * 2);
  for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) {
    const c = a.get(x, y);
    const [n, e, b, w] = [a.get(x, y - 1), a.get(x + 1, y), a.get(x, y + 1), a.get(x - 1, y)];
    const k = y * 2 * s.w + x * 2;
    const sharp = n === b || e === w;
    s.data[k] = !sharp && w === n ? n : c;
    s.data[k + 1] = !sharp && n === e ? e : c;
    s.data[k + s.w] = !sharp && w === b ? b : c;
    s.data[k + s.w + 1] = !sharp && b === e ? e : c;
  }
  return s;
}

/** How many times bigger `smooth` makes things. */
export const SMOOTH = 4;

/** A big smooth copy to take pixels from when a sprite is turned or stretched. */
export const smooth = (a: Surface): Surface => double(double(a));
