import { BLACK, LETTERS, SKY } from '../../engine/palette.ts';
import type { Palette } from '../../engine/palette.ts';
import { CLEAR } from '../../engine/surface.ts';
import type { Surface } from '../../engine/surface.ts';
import type { SpriteId } from './art.ts';
import { STYLE_8 } from './eight.ts';

/**
 * How the game looks, which is as a Nintendo Entertainment System would have drawn it. The pages that show the
 * first climb by itself (`8-bit/`, `16-bit/` and `32-bit/`) change that before anything else is loaded.
 */
export interface Style {
  /** How many bits, which is also the name of its page. */
  bits: 8 | 16 | 32;
  /** Its own drawings. Anything left out is taken from the 32-bit ones. */
  sprites: Partial<Record<SpriteId, string>>;
  /** The colours of a climb on one row of the screen, or null for the 32-bit ones. */
  colours: ((climb: number, y: number, tall: number) => Palette) | null;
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

/** The look the game had before, kept for the first climb. */
export const STYLE_32: Style = { bits: 32, sprites: {}, colours: null, view: null, short: true, planes: 2, dots: true, capitals: false, dark: false, sets: {}, tile: 0 };
export const style: Style = { ...STYLE_8 };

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
  Object.assign(style, STYLE_8, s);
  for (const act of watching) act();
}
