/** Palette slots. Scenery uses the first six; the last two never change, so characters stay legible. */
export const SKY = 0; // backdrop
export const FAR = 1; // distant silhouettes
export const MID = 2; // near silhouettes
export const FILL = 3; // inside of anything solid
export const LINE = 4; // edges: if it has a LINE edge on top, you can stand on it
export const YOLK = 5; // the one colour: beaks, lit windows, bouncy things, danger on the clock
export const BLACK = 6;
export const WHITE = 7;
export const DIM = 8; // scenery detail between FILL and LINE
export const GLOW = 9; // moon and sun

export type Palette = Uint32Array;

const abgr = (hex: string): number => {
  const v = parseInt(hex.slice(1), 16);
  return (0xff000000 | ((v & 0xff) << 16) | (v & 0xff00) | ((v >> 16) & 0xff)) >>> 0;
};

/** Slot order: SKY, FAR, MID, FILL, LINE, YOLK, BLACK, WHITE, DIM, GLOW. Unlisted slots are transparent. */
export function palette(...hex: string[]): Palette {
  const p = new Uint32Array(256);
  hex.forEach((h, i) => (p[i] = abgr(h)));
  return p;
}
