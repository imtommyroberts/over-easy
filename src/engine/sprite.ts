import * as slot from './palette.ts';
import { CLEAR, Surface } from './surface.ts';

/** The letters sprites are written in. */
export const INK: Record<string, number> = {
  '.': CLEAR,
  ' ': CLEAR,
  '#': slot.BLACK,
  s: slot.SKY, f: slot.FAR, m: slot.MID, d: slot.DIM, g: slot.GLOW,
  u: slot.WHITE_3, v: slot.WHITE_2, w: slot.WHITE_1, o: slot.WHITE,
  A: slot.RUST, a: slot.ORANGE, y: slot.YOLK, h: slot.YOLK_LIGHT,
  R: slot.WINE, r: slot.RED, P: slot.PINK,
  B: slot.NAVY, b: slot.BLUE, c: slot.ICE,
  ...Object.fromEntries([...'12345'].map((ch, i) => [ch, slot.WOOD[i]!])),
  ...Object.fromEntries([...'6789'].map((ch, i) => [ch, slot.LEAF[i]!])),
  ...Object.fromEntries([...'eixz'].map((ch, i) => [ch, slot.STONE[i]!])),
  ...Object.fromEntries([...'HJKM'].map((ch, i) => [ch, slot.TRUNK[i]!])),
};

/** Turn rows of text into a surface. */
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

/** Twice the size, but still made of single pixels: the stair steps are rounded off. Big letters are made this way. */
export function double(a: Surface): Surface {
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
