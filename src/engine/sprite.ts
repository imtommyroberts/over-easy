import { BLACK, DIM, FILL, LINE, MID, WHITE, YOLK } from './palette.ts';
import { CLEAR, Surface } from './surface.ts';

const INK: Record<string, number> = {
  '.': CLEAR,
  ' ': CLEAR,
  '#': BLACK,
  o: WHITE,
  y: YOLK,
  L: LINE,
  F: FILL,
  m: MID,
  d: DIM,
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
