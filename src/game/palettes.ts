import { palette } from '../engine/palette.ts';

const BLACK = '#0a0a0a';
const WHITE = '#ffffff';

/** White on black in the woods and the town. Above the clouds it is day, and everything turns inside out. */
//                             SKY    PAPER  LINE   BLACK  WHITE  RED        YELLOW     GREEN
export const PALETTES = [
  /* The woods */ palette(BLACK, BLACK, WHITE, BLACK, WHITE, '#ff3b30', '#ffd21f', '#35d46a'),
  /* The town  */ palette(BLACK, BLACK, WHITE, BLACK, WHITE, '#ff3b30', '#ffd21f', '#35d46a'),
  /* The sky   */ palette(WHITE, WHITE, BLACK, BLACK, WHITE, '#f0281e', '#ffc800', '#18b352'),
] as const;
