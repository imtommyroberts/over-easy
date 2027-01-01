import { palette } from '../engine/palette.ts';

const BLACK = '#0a0a0a';
const WHITE = '#ffffff';

/** White on black everywhere. Each climb keeps an entry of its own, so that one can be changed alone. */
//                             SKY    PAPER  LINE   BLACK  WHITE  RED        YELLOW     GREEN
export const PALETTES = [
  /* The woods */ palette(BLACK, BLACK, WHITE, BLACK, WHITE, '#ff3b30', '#ffd21f', '#35d46a'),
  /* The town  */ palette(BLACK, BLACK, WHITE, BLACK, WHITE, '#ff3b30', '#ffd21f', '#35d46a'),
  /* The sky   */ palette(BLACK, BLACK, WHITE, BLACK, WHITE, '#ff3b30', '#ffd21f', '#35d46a'),
] as const;
