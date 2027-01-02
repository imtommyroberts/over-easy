/** Contact sheet of the sprites: [BITS=8] node tools/sheet.ts out.png [part of the name] [climb whose colours to use] [zoom] [width] */
import { bits } from './dress.ts';
import { writePng } from './png.ts';
import { Surface } from '../src/engine/surface.ts';
import { PALETTES } from '../src/game/palettes.ts';
import { art } from '../src/game/art/art.ts';
import type { SpriteId } from '../src/game/art/art.ts';
import { SPRITES } from '../src/game/art/sprites.ts';
import { style } from '../src/game/art/style.ts';

const [, , path, name = '', climb = '0', zoom = '4', width = '400'] = process.argv;
const pal = style.colours?.(60, 100) ?? PALETTES[Number(climb)]!;
const [z, wide] = [Number(zoom), Number(width)];
const at: [Surface, number, number][] = [];
let [x, y, tall] = [4, 4, 0];
for (const id of (Object.keys(bits === 32 ? SPRITES : style.sprites) as SpriteId[]).filter((k) => k.includes(name))) {
  const a = art(id);
  if (x + a.w + 4 > wide && x > 4) [x, y, tall] = [4, y + tall + 4, 0];
  at.push([a, x, y]);
  x += a.w + 4;
  tall = Math.max(tall, a.h);
}
const sheet = new Surface(wide, y + tall + 4, 0);
for (const [a, left, top] of at) sheet.blit(a, left, top);
const px = new Uint32Array(sheet.w * sheet.h * z * z);
for (let j = 0; j < sheet.h * z; j++) for (let i = 0; i < sheet.w * z; i++) px[j * sheet.w * z + i] = pal[sheet.data[Math.floor(j / z) * sheet.w + Math.floor(i / z)]!]!;
writePng(path!, sheet.w * z, sheet.h * z, px);
