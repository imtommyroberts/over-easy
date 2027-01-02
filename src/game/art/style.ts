import { BLACK, LETTERS, SKY } from '../../engine/palette.ts';
import type { Palette } from '../../engine/palette.ts';
import { CLEAR } from '../../engine/surface.ts';
import type { Surface } from '../../engine/surface.ts';
import type { SpriteId } from './art.ts';

/**
 * How the game looks. It starts out as the real, 32-bit game. The pages that show the first climb as an older
 * machine would have drawn it (`8-bit/` and `16-bit/`) put on another style before anything else is loaded.
 */
export interface Style {
  /** How many bits, which is also the name of its page. */
  bits: 8 | 16 | 32;
  /** Its own drawings. Anything left out is drawn as in the 32-bit game. */
  sprites: Partial<Record<SpriteId, string>>;
  /** Its colours on one row of the screen, or null for the real game's, which change from climb to climb. */
  colours: ((y: number, tall: number) => Palette) | null;
  /** The size of the machine's picture, or null to fill the window. */
  view: { w: number; h: number } | null;
  /** Only the first climb, with a title and an ending of its own, and no leaderboard. */
  short: boolean;
  /** Layers behind the climb that scroll by themselves. */
  planes: 0 | 1 | 2;
  /** Whether things can be thinned out with dots. If not, they flicker. */
  dots: boolean;
  /** Whether there are only capitals, all of one width. */
  capitals: boolean;
  /** White writing on dark boxes, instead of black on white. */
  dark: boolean;
  /** Letters of the colours that can be used together, or nothing if any can. */
  sets: Readonly<Record<string, string>>;
  /** Each square this size picks its own set. 0 if the whole picture has to keep to one. */
  tile: number;
}

export const REAL: Style = { bits: 32, sprites: {}, colours: null, view: null, short: false, planes: 2, dots: true, capitals: false, dark: false, sets: {}, tile: 0 };
export const style: Style = { ...REAL };

/** The top left corner of every square that mixes colours the machine could not have shown together. */
export function broken(s: Surface, { sets, tile, bits }: Pick<Style, 'sets' | 'tile' | 'bits'> = style): { x: number; y: number }[] {
  const all = Object.values(sets).map((letters) => new Set([...letters].map((ch) => LETTERS[ch]!)));
  if (!all.length) return [];
  // Black is in every set on the 8-bit machine, which also uses it for the sky.
  if (bits === 8) for (const set of all) set.add(BLACK).add(SKY);
  const [tw, th] = tile ? [tile, tile] : [s.w, s.h];
  const out: { x: number; y: number }[] = [];
  for (let y = 0; y < s.h; y += th) for (let x = 0; x < s.w; x += tw) {
    const used = new Set<number>();
    for (let j = y; j < Math.min(y + th, s.h); j++) for (let i = x; i < Math.min(x + tw, s.w); i++) if (s.data[j * s.w + i] !== CLEAR) used.add(s.data[j * s.w + i]!);
    if (!all.some((set) => [...used].every((c) => set.has(c)))) out.push({ x, y });
  }
  return out;
}

const watching: (() => void)[] = [];
/** Runs whenever the style changes, for whoever keeps pictures. */
export const onWear = (act: () => void): void => void watching.push(act);

export function wear(s: Partial<Style>): void {
  Object.assign(style, REAL, s);
  for (const act of watching) act();
}
