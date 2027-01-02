import * as slot from '../../engine/palette.ts';
import { palette } from '../../engine/palette.ts';
import type { Palette } from '../../engine/palette.ts';
import { SPRITES_8 } from './sprites8.ts';
import type { Style } from './style.ts';

/**
 * The game as a Nintendo Entertainment System would have drawn it: 256 by 240, in colours from the machine's own
 * list. Every 8x8 tile is black and three colours from one of these sets, and nothing behind the climb scrolls by
 * itself. `broken` in `style.ts` says where a drawing does not keep to it.
 */
export const SETS_8: Readonly<Record<string, string>> = {
  'Far away': 'mdg', 'Wood': '135', 'Leaves and bark': '793', 'Writing and signs': 'oyr',
  'The bird': 'oa', 'Brown birds': '35', 'Blue birds': 'oba', 'Thorns and the woodpecker': 'ora',
};

const LEAVES = [slot.LEAF[1], slot.LEAF[3]] as const;
const FAR = [slot.SKY, slot.MID, slot.DIM, slot.GLOW] as const;
const set = (slots: readonly number[], colours: string): Record<number, string> => Object.fromEntries(colours.split(' ').map((c, i) => [slots[i]!, c]));

/** The same in every climb. By their numbers on the machine: 0F, 08, 17, 37, 30, 28, 27, 16 and 11. */
const SAME = {
  [slot.BLACK]: '#000000', [slot.WOOD[0]]: '#402c00', [slot.WOOD[2]]: '#c84c0c', [slot.WOOD[4]]: '#fcd8a8',
  [slot.WHITE]: '#fcfcfc', [slot.WHITE_1]: '#fcfcfc', [slot.YOLK]: '#f0bc3c', [slot.ORANGE]: '#fc9838', [slot.RED]: '#d82800', [slot.BLUE]: '#0070ec',
};
/** A climb changes two of its sets, as a cartridge would: what is far away, and the leaves. */
export const PALETTES_8: readonly Palette[] = [
  /* The woods: 0F, 0C, 1C, 3C, 1A and 29 */ palette({ ...SAME, ...set(FAR, '#000000 #183c5c #008088 #9cfcf0'), ...set(LEAVES, '#00a800 #80d010') }),
  /* The town: 0F, 01, 22, 38, 1A and 29 */ palette({ ...SAME, ...set(FAR, '#000000 #24188c #5c94fc #fce4a0'), ...set(LEAVES, '#00a800 #80d010') }),
  /* The sky: 22, 31, 30, 38, 25 and 35 */ palette({ ...SAME, ...set(FAR, '#5c94fc #a8e4fc #fcfcfc #fce4a0'), ...set(LEAVES, '#fc74b4 #fcc4d8') }),
];

export const STYLE_8: Style = { bits: 8, sprites: SPRITES_8, colours: (climb) => PALETTES_8[climb]!, view: { w: 256, h: 240 }, short: false, planes: 0, dots: false, capitals: true, dark: true, sets: SETS_8, tile: 8 };
