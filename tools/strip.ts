/** Paint a stretch of the static world to a PNG: node tools/strip.ts out.png section fromHeight [columns] [viewW] */
import { writePng } from './png.ts';
import { CLEAR, Surface } from '../src/engine/surface.ts';
import { buildLevel } from '../src/game/level/index.ts';
import { PALETTES } from '../src/game/palettes.ts';
import { FAR_RATE, NEAR_RATE, paintScenery } from '../src/game/paint/scenery.ts';

const [, , path, sec = '0', from = '0', cols = '3', view = '384'] = process.argv;
const level = buildLevel();
const t0 = performance.now();
const sc = paintScenery(level);
console.log('painted in', (performance.now() - t0).toFixed(0), 'ms');
const VW = Number(view), VH = 240, Z = 2, n = Number(cols);
const s = level.sections[Number(sec)]!;
const pal = PALETTES[Number(sec)]!;
const out = new Uint32Array((VW * Z + 8) * n * VH * Z).fill(0xff888888);
const stride = (VW * Z + 8) * n;
for (let c = 0; c < n; c++) {
  const camY = s.floor + 24 - VH - Number(from) - c * VH;
  const camX = 160 - VW / 2;
  const frame = new Surface(VW, VH);
  const layer = new Surface(VW, VH);
  frame.window(sc.far, camX + 160, Math.round((camY - sc.top) * FAR_RATE), 0);
  for (const [src, sy] of [[sc.near, Math.round((camY - sc.top) * NEAR_RATE)], [sc.world, camY - sc.top], [sc.front, camY - sc.top]] as const) {
    layer.window(src, camX + 160, sy);
    frame.blit(layer, 0, 0);
  }
  for (let y = 0; y < VH * Z; y++) for (let x = 0; x < VW * Z; x++) {
    const v = frame.data[(y / Z | 0) * VW + (x / Z | 0)]!;
    out[y * stride + c * (VW * Z + 8) + x] = v === CLEAR ? 0xffff00ff : pal[v]!;
  }
}
writePng(path!, stride, VH * Z, out);
