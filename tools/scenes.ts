/**
 * Photographs the scripted moments: the owl, both checkpoints, and the ending.
 *   node tools/scenes.ts outDir [viewW] [viewH] [zoom]
 */
import { join } from 'node:path';
import { emptySave } from '../src/game/game.ts';
import type { Game } from '../src/game/game.ts';
import { photograph, press, quiet, run, still, strip } from './shot.ts';

const [, , dir = '.', vw = '384', vh = '240', zoom = '2'] = process.argv;
const [w, h, z] = [Number(vw), Number(vh), Number(zoom)];
type Shot = ReturnType<typeof photograph>;
const snap = (g: Game): Shot => photograph(g, w, h, z);

/** Start a climb at a section and get straight to playing. */
function at(section: number): Game {
  const g = quiet({ ...emptySave(), section, time: 200 });
  g.resize(w, h);
  run(g, 1);
  g.update(press);
  for (let i = 0; i < 120 * 30 && g.mode !== 'play'; i++) g.update(i % 40 === 0 ? press : still);
  return g;
}
/** Put the egg just above the finish line of its section. */
function finish(g: Game): void {
  const e = g.sim.egg;
  const s = g.level.sections[g.sim.section]!;
  g.update(press);
  run(g, 0.3);
  const goal = g.level.plats.find((p) => p.goal === g.sim.section)!;
  e.x = goal.x + goal.w / 2 + 10;
  e.y = s.top - 24;
  e.vx = e.vy = 0;
  e.ground = -1;
  e.peak = e.lastGround = e.y;
}
const next = (g: Game): void => {
  g.update(press);
  g.update(still);
  g.update(press);
};

{
  const g = at(0);
  finish(g);
  run(g, 0.5);
  const a = snap(g);
  run(g, 0.35);
  const b = snap(g);
  run(g, 1.6);
  strip(join(dir, 'mayor.png'), [a, b, snap(g)]);
}
{
  const g = at(1);
  finish(g);
  run(g, 2.4);
  const shots = [snap(g)];
  for (let i = 0; i < 3; i++) {
    next(g);
    run(g, 0.7);
  }
  shots.push(snap(g));
  run(g, 2.6);
  shots.push(snap(g));
  strip(join(dir, 'rooster.png'), shots);
}
{
  const g = quiet();
  g.resize(w, h);
  run(g, 1);
  g.update(press);
  run(g, 8);
  const shots = [snap(g)];
  next(g);
  run(g, 1.5);
  shots.push(snap(g));
  strip(join(dir, 'owl.png'), shots);
}
{
  const g = at(2);
  finish(g);
  run(g, 1.6);
  const shots = [snap(g)];
  run(g, 2.4);
  shots.push(snap(g));
  for (let i = 0; i < 3; i++) {
    next(g);
    run(g, 0.4);
  }
  run(g, 1.3);
  shots.push(snap(g));
  run(g, 4);
  shots.push(snap(g));
  strip(join(dir, 'home.png'), shots);
}
