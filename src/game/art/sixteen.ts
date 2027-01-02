import * as slot from '../../engine/palette.ts';
import { palette } from '../../engine/palette.ts';
import type { Palette } from '../../engine/palette.ts';
import { SPRITES_16 } from './sprites16.ts';
import { wear } from './style.ts';

/**
 * The woods as a Sega Mega Drive would have drawn them: 320 by 224, which is the width of the climb. It had 512
 * colours to choose from, eight steps each of red, green and blue, and four sets of 15 to put on the screen.
 * One layer scrolls behind the climb. `broken` in `style.ts` says where a drawing does not keep to it.
 */
export const SETS_16: Readonly<Record<string, string>> = { 'Far away': 'FfGDmEdlgj', 'The great tree': 'XHJKMLN', 'Ledges': 'S67C8912W345eix', 'Everybody, and the writing': '#owvuhyaAPrRcbB' };

const level = (d: string): string => Math.round((Number(d) * 255) / 7).toString(16).padStart(2, '0');
/** A colour as three steps from 0 to 7. */
const rgb = (steps: string): string => `#${[...steps].map(level).join('')}`;

/** Every colour but the sky, by the letter sprites are written in. */
const COLOURS = `F012 f123 G134 D001 m012 E023 d134 l245 g676 j465  X001 H101 J102 K213 M324 L435 N546
  S012 6022 7032 C142 8362 9673 1201 2311 W411 3521 4632 5764 e112 i223 x445
  #001 o777 w567 v356 u234 h775 y761 a740 A520 P755 r712 R302 c367 b147 B114`.trim().split(/\s+/);

/** The sky from the top of the screen to the bottom. The machine could change one colour as it drew each row. */
const SKY = ['001', '002', '003', '013', '014', '024'];

const inks = (sky: string): Palette => palette({ ...Object.fromEntries(COLOURS.map((c) => [slot.LETTERS[c[0]!]!, rgb(c.slice(1))])), [slot.SKY]: rgb(sky) });
const SKIES = SKY.map(inks);
export const PALETTE_16 = SKIES[4]!;

/** Between two colours of sky, every other row is already the next one. */
const colours = (y: number, tall: number): Palette => {
  const at = Math.max(0, Math.min(0.999, y / tall)) * (SKY.length - 1) + 0.5;
  const k = Math.floor(at);
  const mixed = at - k > 0.72 && Math.floor(y) % 2 === 0;
  return SKIES[Math.min(SKY.length - 1, k + (mixed ? 1 : 0))]!;
};

export const STYLE_16 = { bits: 16, sprites: SPRITES_16, colours, view: { w: 320, h: 224 }, short: true, planes: 1, dots: true, capitals: false, dark: true, sets: SETS_16, tile: 0 } as const;
wear(STYLE_16);
