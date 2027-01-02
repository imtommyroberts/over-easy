import * as slot from '../engine/palette.ts';
import { palette, skies } from '../engine/palette.ts';
import type { Palette } from '../engine/palette.ts';
import { style } from './art/style.ts';

const ramp = (slots: readonly number[], colours: string): Record<number, string> => Object.fromEntries(colours.split(' ').map((c, i) => [slots[i]!, c]));

/** What characters are made of. The same in every climb, so that they are always themselves. */
const CAST = {
  [slot.WHITE]: '#fffaf0', [slot.YOLK]: '#ffc737', [slot.YOLK_LIGHT]: '#ffec9c', [slot.ORANGE]: '#f08b32', [slot.RUST]: '#a8452e',
  [slot.PINK]: '#ff9d94', [slot.RED]: '#e6435a', [slot.WINE]: '#94264f', [slot.ICE]: '#a4e8f0', [slot.BLUE]: '#4a90de', [slot.NAVY]: '#2b4b96',
};
const WHITES = [slot.WHITE_1, slot.WHITE_2, slot.WHITE_3];
const BACK = [slot.SKY, slot.FAR, slot.MID, slot.DIM, slot.GLOW, slot.BLACK];

/** Moonlit teal, warm dusk, blue morning. Shadows lean towards violet and lights towards yellow. */
export const PALETTES: readonly Palette[] = [
  /* The woods */ palette({
    ...CAST, ...ramp(BACK, '#245a68 #2a6a73 #205563 #2f7075 #cfeec2 #0c1428'), ...ramp(WHITES, '#cfe2dc #8fb3b6 #567c8c'),
    ...ramp(slot.WOOD, '#3a2440 #633845 #935747 #c48553 #ecbb78'), ...ramp(slot.LEAF, '#15504f #23804f #66b545 #d0ea62'),
    ...ramp(slot.STONE, '#2b3553 #475880 #7c90b0 #bccbdc'), ...ramp(slot.TRUNK, '#102836 #183a48 #24505a #3a6c6c'),
  }),
  /* The town  */ palette({
    ...CAST, ...ramp(BACK, '#57347a #553580 #4a3280 #614690 #ffe9ae #170f2e'), ...ramp(WHITES, '#dccfec #a897ca #70609e'),
    ...ramp(slot.WOOD, '#3c1f42 #6b304c #a04c4d #d57f54 #f7bd75'), ...ramp(slot.LEAF, '#1f4a5c #2f8062 #74ba52 #d6ec68'),
    ...ramp(slot.STONE, '#2c2858 #484284 #6f6ab4 #aeaae2'), ...ramp(slot.TRUNK, '#24164a #36245c #4e3672 #6e4c8a'),
  }),
  /* The sky   */ palette({
    ...CAST, ...ramp(BACK, '#6cbde6 #a5dcf0 #c9edf4 #eefaf6 #fff4c8 #2c2450'), ...ramp(WHITES, '#d6e8f8 #a6c6ea #7896cc'),
    ...ramp(slot.WOOD, '#55304f #8c4b56 #c47558 #e8a669 #ffd896'), ...ramp(slot.LEAF, '#8c3a6c #d05c88 #f792a6 #ffd6d2'),
    ...ramp(slot.STONE, '#5a5b94 #7f86bc #a9b6dc #dbe6f4'), ...ramp(slot.TRUNK, '#7c83bc #929ccc #abb7dc #c6d2ea'),
  }),
];

/** Bands of sky from the top of the screen to the bottom. */
const BANDS = 14;
const SKIES = [
  skies(PALETTES[0]!, ['#1b4257', '#24606c', '#3c8580'], BANDS),
  skies(PALETTES[1]!, ['#33256a', '#643a80', '#b45c80'], BANDS),
  skies(PALETTES[2]!, ['#3f97d8', '#7cc8ec', '#d3eee6'], BANDS),
];

/** The colours of one climb for showing single things in, wherever they would be on the screen. */
export const coloursOf = (climb: number): Palette => style.colours?.(climb, 60, 100) ?? PALETTES[climb]!;

/** The colours of one climb on one row of the screen. */
export const coloursAt = (climb: number, y: number, tall: number): Palette =>
  style.colours?.(climb, y, tall) ?? SKIES[climb]![Math.max(0, Math.min(BANDS - 1, Math.floor((y / tall) * BANDS)))]!;
