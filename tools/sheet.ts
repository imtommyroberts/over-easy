/** Contact sheet of every character: node tools/sheet.ts out.png [palette] [zoom] */
import { writePng } from './png.ts';
import { Surface } from '../src/engine/surface.ts';
import { PALETTES } from '../src/game/palettes.ts';
import { art } from '../src/game/art/art.ts';
import type { SpriteId } from '../src/game/art/art.ts';
import { SPRITES } from '../src/game/art/sprites.ts';

const pal = PALETTES[Number(process.argv[3] ?? 1)]!;
const Z = Number(process.argv[4] ?? 3);
const all = (Object.keys(SPRITES) as SpriteId[]).filter((id) => /^(The bird|Birds)\//.test(id)).map(art);
const ACROSS = 10;
const CELL = 36;
const sheet = new Surface(ACROSS * CELL, Math.ceil(all.length / ACROSS) * CELL, 0);
all.forEach((a, i) => sheet.blit(a, (i % ACROSS) * CELL + (CELL - a.w) / 2, (Math.floor(i / ACROSS) + 1) * CELL - 2 - a.h));
const px = new Uint32Array(sheet.w * Z * sheet.h * Z);
for (let j = 0; j < sheet.h * Z; j++) for (let i = 0; i < sheet.w * Z; i++) px[j * sheet.w * Z + i] = pal[sheet.data[((j / Z) | 0) * sheet.w + ((i / Z) | 0)]!]!;
writePng(process.argv[2]!, sheet.w * Z, sheet.h * Z, px);
