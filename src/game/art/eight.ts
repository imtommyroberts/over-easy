import * as slot from '../../engine/palette.ts';
import { palette } from '../../engine/palette.ts';
import { SPRITES_8 } from './sprites8.ts';
import { wear } from './style.ts';

/**
 * The woods as a Nintendo Entertainment System would have drawn them: 256 by 240, in colours from the machine's
 * own list. Every 8x8 tile is black and three colours from one of these sets, and nothing behind the climb
 * scrolls by itself. `broken` in `style.ts` says where a drawing does not keep to it.
 */
export const SETS_8: Readonly<Record<string, string>> = {
  'Far away': 'mdg', 'Wood': '135', 'Leaves and bark': '793', 'Writing and signs': 'oyr',
  'The bird': 'oa', 'Brown birds': '35', 'Blue birds': 'oba', 'Thorns and the woodpecker': 'ora',
};

const LEAVES = [slot.LEAF[1], slot.LEAF[3]] as const;
/** By their numbers on the machine: 0F, 0C, 1C, 3C, 08, 17, 37, 1A, 29, 30, 28, 27, 16 and 11. */
export const PALETTE_8 = palette({
  [slot.SKY]: '#000000', [slot.BLACK]: '#000000', [slot.MID]: '#183c5c', [slot.DIM]: '#008088', [slot.GLOW]: '#9cfcf0',
  [slot.WOOD[0]]: '#402c00', [slot.WOOD[2]]: '#c84c0c', [slot.WOOD[4]]: '#fcd8a8', [LEAVES[0]]: '#00a800', [LEAVES[1]]: '#80d010',
  [slot.WHITE]: '#fcfcfc', [slot.WHITE_1]: '#fcfcfc', [slot.YOLK]: '#f0bc3c', [slot.ORANGE]: '#fc9838', [slot.RED]: '#d82800', [slot.BLUE]: '#0070ec',
});

export const STYLE_8 = { bits: 8, sprites: SPRITES_8, colours: () => PALETTE_8, view: { w: 256, h: 240 }, short: true, planes: 0, dots: false, capitals: true, dark: true, sets: SETS_8, tile: 8 } as const;
wear(STYLE_8);
