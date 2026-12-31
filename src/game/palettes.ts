import { palette } from '../engine/palette.ts';

/**
 * Two tones and one colour. The colour is yolk, and there is more of it the higher you get: sparks in
 * the forest, lit windows in the town, and then the entire sky.
 */
//                             SKY        FAR        MID        FILL       LINE       YOLK       BLACK      WHITE      DIM        GLOW
export const PALETTES = [
  /* The Understory */ palette('#0e1613', '#14201b', '#1d2d26', '#070b09', '#f3eee0', '#ffc52b', '#070b09', '#fffbf0', '#43594d', '#2a4035'),
  /* Upper Perching */ palette('#1b1e44', '#242858', '#30366f', '#0f1130', '#f3eee0', '#ffc52b', '#0f1130', '#fffbf0', '#626bab', '#a3aadd'),
  /* Thin Air       */ palette('#ffc52b', '#ffd35a', '#f5b414', '#fffbf0', '#1c1710', '#f2542d', '#1c1710', '#fffbf0', '#c98d08', '#ffe694'),
] as const;
