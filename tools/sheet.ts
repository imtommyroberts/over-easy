/** Contact sheet of every character: node tools/sheet.ts out.png [palette] */
import { writePng } from './png.ts';
import { CLEAR, Surface } from '../src/engine/surface.ts';
import { PALETTES } from '../src/game/palettes.ts';
import { art } from '../src/game/art/art.ts';
import type { SpriteId } from '../src/game/art/art.ts';
import { SPRITES } from '../src/game/art/sprites.ts';
import * as birds from '../src/game/art/birds.ts';

const pal = PALETTES[Number(process.argv[3] ?? 1)]!;
const rows: Surface[][] = [];
const player = (Object.keys(SPRITES) as SpriteId[]).filter((id) => id.startsWith('The bird/')).map(art);
for (let i = 0; i < player.length; i += 13) rows.push(player.slice(i, i + 13));
const { OWL, MAYOR, ROOSTER, SPARROW, WOODPECKER, STORK_STAND, HATS } = birds;
rows.push([OWL.idle, OWL.blink, OWL.talk, MAYOR.idle, MAYOR.blink, MAYOR.talk, ROOSTER.idle, ROOSTER.blink, ROOSTER.talk, ROOSTER.crow, STORK_STAND.idle, STORK_STAND.blink, STORK_STAND.talk]);
rows.push([SPARROW.stand, SPARROW.peck, SPARROW.flapUp, SPARROW.flapDown, ...WOODPECKER, ...Object.values(HATS)]);
rows.push([0, 1, 2, 3, 4, 5].map((i) => birds.drawStork((i / 6) * 6.283)));
rows.push([0, 1, 2, 3, 4, 5].map((i) => birds.drawGoose((i / 6) * 6.283)));
const w = Math.max(...rows.map((r) => r.reduce((a, s) => a + s.w + 3, 0)));
const h = rows.reduce((a, r) => a + Math.max(...r.map((s) => s.h)) + 4, 0);
const sheet = new Surface(w, h, 0);
let y = 2;
for (const r of rows) {
  let x = 2;
  const tall = Math.max(...r.map((s) => s.h));
  for (const s of r) {
    sheet.blit(s, x - s.ox * 0, y + tall - s.h);
    x += s.w + 3;
  }
  y += tall + 4;
}
const Z = Number(process.argv[4] ?? 3);
const px = new Uint32Array(w * Z * h * Z);
for (let j = 0; j < h * Z; j++) for (let i = 0; i < w * Z; i++) {
  const c = sheet.data[((j / Z) | 0) * w + ((i / Z) | 0)]!;
  px[j * w * Z + i] = c === CLEAR ? pal[0]! : pal[c]!;
}
writePng(process.argv[2]!, w * Z, h * Z, px);
console.log(w * Z, h * Z);
