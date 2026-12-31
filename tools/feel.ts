/** Prints what the tuning numbers actually produce: jump arcs, reach, stopping distance. */
import { Builder } from '../src/game/level/builder.ts';
import { Sim } from '../src/game/sim.ts';
import { DT } from '../src/game/tuning.ts';

const flat = new Builder();
flat.section('test', 2000, 0);
const sim = new Sim(flat.done());
const start = sim.save();

const run = (ticks: number, x: number, jump: (t: number) => boolean, each?: (t: number) => void): void => {
  let was = false;
  for (let i = 0; i < ticks; i++) {
    const j = jump(i);
    sim.step({ x, jump: j, pressed: j && !was });
    was = j;
    each?.(i);
  }
};

for (const hold of [2, 8, 16, 99]) {
  sim.load(start);
  let top = 0, air = 0;
  run(150, 0, (t) => t < hold, () => { top = Math.max(top, -sim.egg.y); if (sim.egg.ground < 0) air++; });
  console.log(`hold ${(hold * DT * 1000).toFixed(0).padStart(4)}ms  height ${top.toFixed(1)}  air ${(air * DT).toFixed(3)}s`);
}

sim.load(start);
let t100 = -1;
run(60, 1, () => false, (t) => { if (t100 < 0 && sim.egg.vx >= 112) t100 = t + 1; });
const x0 = sim.egg.x;
let stop = 0;
run(60, 0, () => false, () => { if (sim.egg.vx > 0) stop++; });
console.log(`full speed in ${(t100 * DT * 1000).toFixed(0)}ms, stops in ${(stop * DT * 1000).toFixed(0)}ms over ${(sim.egg.x - x0).toFixed(1)}px`);

sim.load(start);
run(60, 1, () => false);
const y0 = sim.egg.y, from = sim.egg.x;
const reach: Record<number, number> = {};
run(200, 1, () => true, () => {
  const up = y0 - sim.egg.y;
  if (sim.egg.vy > 0) for (const h of [44, 40, 36, 32, 24, 16, 0]) if (reach[h] === undefined && up <= h) reach[h] = sim.egg.x - from;
});
console.log('running-jump reach by rise:', Object.entries(reach).map(([h, d]) => `+${h}: ${d.toFixed(0)}`).join('  '));
