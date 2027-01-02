/**
 * Runs the real game without a browser and photographs it.
 *   node tools/shot.ts out.png <scenario> [viewW] [viewH] [zoom]
 */
import { bits } from './dress.ts';
import { writePng } from './png.ts';
import { colourize } from '../src/engine/frame.ts';
import { Game, emptySave } from '../src/game/game.ts';
import type { Save } from '../src/game/game.ts';
import type { Level } from '../src/game/level/types.ts';
import type { Controls } from '../src/game/sim.ts';

/** The size of the picture when nobody asks for another. */
export const SIZE = bits === 32 ? [384, 240] : bits === 16 ? [320, 224] : [256, 240];

export const still: Controls = { x: 0, jump: false, pressed: false };
export const press: Controls = { x: 0, jump: true, pressed: true };

export function quiet(save: Save = emptySave(), level?: Level): Game {
  return new Game({ play() {}, chirp() {}, tune() {}, wind() {}, load: () => ({ ...save }), save() {} }, level);
}

export function photograph(g: Game, w: number, h: number, z: number): { px: Uint32Array; w: number; h: number } {
  const { layers, tint } = g.draw(1);
  const W = Math.floor(w * z);
  const H = Math.floor(h * z);
  const out = new Uint32Array(W * H).fill(0xff000000);
  for (const l of layers) {
    const buf = new Uint32Array(l.s.w * l.s.h);
    colourize(l, tint, buf);
    const ox = Math.round(l.x * z);
    const oy = Math.round(l.y * z);
    for (let y = Math.max(0, oy); y < Math.min(H, oy + l.s.h * z); y++) {
      const sy = Math.floor((y - oy) / z);
      for (let x = Math.max(0, ox); x < Math.min(W, ox + l.s.w * z); x++) {
        const c = buf[sy * l.s.w + Math.floor((x - ox) / z)]!;
        if (c) out[y * W + x] = c;
      }
    }
  }
  return { px: out, w: W, h: H };
}

/** Lay several photographs side by side. */
export function strip(path: string, shots: { px: Uint32Array; w: number; h: number }[]): void {
  const gap = 6;
  const w = shots.reduce((a, s) => a + s.w + gap, -gap);
  const h = Math.max(...shots.map((s) => s.h));
  const out = new Uint32Array(w * h).fill(0xff808080);
  let x = 0;
  for (const s of shots) {
    for (let y = 0; y < s.h; y++) out.set(s.px.subarray(y * s.w, (y + 1) * s.w), y * w + x);
    x += s.w + gap;
  }
  writePng(path, w, h, out);
}

export const run = (g: Game, seconds: number, c: Controls = still): void => {
  for (let i = 0; i < Math.round(seconds * 120); i++) g.update(c);
};

if (process.argv[1]?.endsWith('shot.ts')) {
  const [, , path, scene = 'title', vw = '384', vh = '240', zoom = '2'] = process.argv;
  const [w, h, z] = [Number(vw), Number(vh), Number(zoom)];
  const g = quiet();
  g.resize(w, h);
  const shots: { px: Uint32Array; w: number; h: number }[] = [];
  const snap = (): void => void shots.push(photograph(g, w, h, z));
  if (scene === 'intro') {
    run(g, 1);
    snap();
    g.update(press);
    run(g, 0.4);
    snap();
    run(g, 1.6);
    snap();
    run(g, 1.5);
    snap();
  } else if (scene === 'owl') {
    run(g, 1);
    g.update(press);
    run(g, 5.3);
    snap();
    run(g, 2.2);
    snap();
    g.update(press);
    g.update(still);
    g.update(press);
    run(g, 1.5);
    snap();
  } else run(g, 1), snap();
  strip(path!, shots);
}
