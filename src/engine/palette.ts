/**
 * Palette slots. A sprite is drawn in slots, not colours, and each climb has its own colour for every slot. So one
 * drawing of a branch belongs to the woods at night, the town at dusk and the sky in the morning.
 *
 * Every material is a ramp, dark to light. What is lit from above uses the light end.
 */
export const SKY = 0; // the open backdrop, which changes colour down the screen
export const FAR = 1; // the furthest silhouettes
export const MID = 2; // nearer silhouettes
export const DIM = 8; // the lit side of a nearer silhouette
export const GLOW = 9; // moon, sun, stars
export const BLACK = 6; // the one outline
export const WHITE = 7;
export const WHITE_1 = 10;
export const WHITE_2 = 11;
export const WHITE_3 = 12;
export const YOLK = 5;
export const YOLK_LIGHT = 13;
export const ORANGE = 14;
export const RUST = 15;
export const PINK = 16;
export const RED = 17;
export const WINE = 18;
export const ICE = 19;
export const BLUE = 20;
export const NAVY = 21;
/** Ramps, darkest first. */
export const WOOD = [22, 23, 24, 25, 26] as const;
export const LEAF = [27, 28, 29, 30] as const;
export const STONE = [31, 32, 33, 34] as const;
export const TRUNK = [35, 36, 37, 38] as const;
export const SLOTS = 51;

/** The letter each slot is written with in a sprite. */
export const LETTERS: Readonly<Record<string, number>> = {
  '#': BLACK,
  s: SKY, f: FAR, m: MID, d: DIM, g: GLOW,
  u: WHITE_3, v: WHITE_2, w: WHITE_1, o: WHITE,
  A: RUST, a: ORANGE, y: YOLK, h: YOLK_LIGHT,
  R: WINE, r: RED, P: PINK,
  B: NAVY, b: BLUE, c: ICE,
  ...Object.fromEntries([...'12345'].map((ch, i) => [ch, WOOD[i]!])),
  ...Object.fromEntries([...'6789'].map((ch, i) => [ch, LEAF[i]!])),
  ...Object.fromEntries([...'eixz'].map((ch, i) => [ch, STONE[i]!])),
  ...Object.fromEntries([...'HJKM'].map((ch, i) => [ch, TRUNK[i]!])),
  // Only the 16-bit woods use these, for more steps in some of the ramps.
  ...Object.fromEntries([...'DEFGljXLNSCW'].map((ch, i) => [ch, 39 + i])),
};

export type Palette = Uint32Array;

const rgb = (hex: string): [number, number, number] => {
  const v = parseInt(hex.slice(1), 16);
  return [v >> 16, (v >> 8) & 0xff, v & 0xff];
};
const abgr = ([r, g, b]: readonly number[]): number => (0xff000000 | (Math.round(b!) << 16) | (Math.round(g!) << 8) | Math.round(r!)) >>> 0;

/** Colours by slot. Anything left out is transparent. */
export function palette(colours: Record<number, string>): Palette {
  const p = new Uint32Array(256);
  for (const [slot, hex] of Object.entries(colours)) p[Number(slot)] = abgr(rgb(hex));
  return p;
}

/** Copies of a palette with the sky in `steps` flat bands, from the first colour at the top to the last at the bottom. */
export function skies(base: Palette, colours: readonly string[], steps: number): Palette[] {
  return Array.from({ length: steps }, (_, i) => {
    const at = (i / (steps - 1)) * (colours.length - 1);
    const k = Math.min(colours.length - 2, Math.floor(at));
    const [a, b] = [rgb(colours[k]!), rgb(colours[k + 1]!)];
    const p = base.slice();
    p[SKY] = abgr(a.map((v, n) => v + (b[n]! - v) * (at - k)));
    return p;
  });
}
