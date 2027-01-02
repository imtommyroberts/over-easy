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
  'The dunnock': 'x3a', 'Brown birds': '35o', 'Slate birds': 'oba', 'Thorns and the woodpecker': 'ora',
};

const LEAVES = [slot.LEAF[1], slot.LEAF[3]] as const;
const FAR = [slot.SKY, slot.MID, slot.DIM, slot.GLOW] as const;
const set = (slots: readonly number[], colours: string): Record<number, string> => Object.fromEntries(colours.split(' ').map((c, i) => [slots[i]!, c]));

/** The same in every climb. By their numbers on the machine: 0F, 08, 17, 37, 30, 28, 27, 16, 00 and 10. */
const SAME = {
  [slot.BLACK]: '#000000', [slot.WOOD[0]]: '#402c00', [slot.WOOD[2]]: '#c84c0c', [slot.WOOD[4]]: '#fcd8a8',
  [slot.WHITE]: '#fcfcfc', [slot.WHITE_1]: '#fcfcfc', [slot.YOLK]: '#f0bc3c', [slot.ORANGE]: '#fc9838', [slot.RED]: '#d82800', [slot.BLUE]: '#747474', [slot.STONE[2]]: '#bcbcbc',
};
/** A climb changes two of its sets, as a cartridge would: what is far away, and the leaves. */
export const PALETTES_8: readonly Palette[] = [
  /* The woods, in the morning: 32, 10, 00, 30, 0A and 29 */ palette({ ...SAME, ...set(FAR, '#c4d4fc #bcbcbc #747474 #fcfcfc'), ...set(LEAVES, '#005000 #80d010') }),
  /* The town, when the lamps come on: 1C, 0C, 08, 38, 09 and 18 */ palette({ ...SAME, ...set(FAR, '#008088 #183c5c #402c00 #fce4a0'), ...set(LEAVES, '#004400 #887000') }),
  /* The sky, at night: 0C, 1C, 00, 38, 09 and 10 */ palette({ ...SAME, ...set(FAR, '#183c5c #008088 #747474 #fce4a0'), ...set(LEAVES, '#004400 #bcbcbc') }),
];

export const STYLE_8: Style = { bits: 8, sprites: SPRITES_8, colours: (climb) => PALETTES_8[climb]!, view: { w: 256, h: 240 }, short: false, planes: 0, dots: false, capitals: true, dark: true, sets: SETS_8, tile: 8 };
