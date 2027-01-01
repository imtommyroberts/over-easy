/**
 * Palette slots. There are two tones and three colours, and each colour means one thing. The background is paper
 * and everything drawn on it is ink, whichever way round they are. Black and white never change, for characters.
 */
export const SKY = 0; // the empty background: the same colour as paper
export const PAPER = 1; // inside of anything solid
export const LINE = 2; // ink. If it has a thick edge of this on top, you can stand on it
export const BLACK = 3;
export const WHITE = 4;
export const RED = 5; // it hurts
export const YELLOW = 6; // it is about to hurt, shut or break
export const GREEN = 7; // it lifts or bounces you

export type Palette = Uint32Array;

const abgr = (hex: string): number => {
  const v = parseInt(hex.slice(1), 16);
  return (0xff000000 | ((v & 0xff) << 16) | (v & 0xff00) | ((v >> 16) & 0xff)) >>> 0;
};

/** Slot order: SKY, PAPER, LINE, BLACK, WHITE, RED, YELLOW, GREEN. Unlisted slots are transparent. */
export function palette(...hex: string[]): Palette {
  const p = new Uint32Array(256);
  hex.forEach((h, i) => (p[i] = abgr(h)));
  return p;
}
