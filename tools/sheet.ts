/** Contact sheet of every character: node tools/sheet.ts out.png [palette] */
import { writePng } from './png.ts';
import { CLEAR, Surface } from '../src/engine/surface.ts';
import { PALETTES } from '../src/game/palettes.ts';
import { drawEgg, restPose } from '../src/game/art/egg.ts';
import type { EggPose } from '../src/game/art/egg.ts';
import * as birds from '../src/game/art/birds.ts';

const pal = PALETTES[Number(process.argv[3] ?? 1)]!;
const rows: Surface[][] = [];
const egg = (o: Partial<EggPose>): Surface => drawEgg({ ...restPose(), ...o });
rows.push([
  egg({}), egg({ eyes: 'shut' }), egg({ face: -1 }), egg({ legs: 'run', stride: 0, lean: 1.5 }), egg({ legs: 'run', stride: 1.2, lean: 1.5 }),
  egg({ legs: 'run', stride: 2.6, lean: 1.5 }), egg({ legs: 'run', stride: 4, lean: 1.5 }), egg({ legs: 'rise', sx: 0.84, sy: 1.2, lean: 1 }),
  egg({ legs: 'fall', sx: 0.94, sy: 1.07, eyes: 'wide' }), egg({ legs: 'grip' }), egg({ sx: 1.32, sy: 0.72 }), egg({ legs: 'splat', sx: 1.5, sy: 0.58, eyes: 'dizzy' }),
  egg({ spin: 0.8, legs: 'none', eyes: 'wide' }), egg({ spin: 2.2, legs: 'none', eyes: 'wide', cracks: 5 }), egg({ cracks: 1 }), egg({ cracks: 3 }), egg({ cracks: 5 }),
]);
const { OWL, MAYOR, ROOSTER, SPARROW, WOODPECKER, STORK_STAND, CHICK, HATS } = birds;
rows.push([OWL.idle, OWL.blink, OWL.talk, MAYOR.idle, MAYOR.blink, MAYOR.talk, ROOSTER.idle, ROOSTER.blink, ROOSTER.talk, ROOSTER.crow, STORK_STAND.idle, STORK_STAND.blink, STORK_STAND.talk]);
rows.push([SPARROW.stand, SPARROW.peck, SPARROW.flapUp, SPARROW.flapDown, ...WOODPECKER, CHICK.idle, CHICK.cheer, ...Object.values(HATS)]);
if (process.argv[5]) rows.splice(0, 1, rows[0]!.slice(-7));
else rows.push([0, 1, 2, 3, 4, 5].map((i) => birds.drawStork((i / 6) * 6.283)));
if (!process.argv[5]) rows.push([0, 1, 2, 3, 4, 5].map((i) => birds.drawGoose((i / 6) * 6.283)));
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
