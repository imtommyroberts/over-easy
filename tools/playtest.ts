/**
 * Measures difficulty: plans a route for one section at one skill level, plays it many times, and
 * reports how long it takes and how often three minutes is enough.
 *
 *   node tools/playtest.ts <section 0-2> <novice|decent|expert> [samples] [runs] [-v]
 */
import { buildLevel } from '../src/game/level/index.ts';
import { Sim } from '../src/game/sim.ts';
import { Bot, laneOf, SKILLS } from './bot.ts';
import { planSection } from './planner.ts';

const section = Number(process.argv[2] ?? 0);
const skill = SKILLS[process.argv[3] ?? 'decent']!;
const samples = Number(process.argv[4] ?? 20);
const runs = Number(process.argv[5] ?? 200);
const verbose = process.argv.includes('-v');

const level = buildLevel();
const sim = new Sim(level);
const { sec, plats, floor, goal, options, best } = planSection(sim, section, skill, samples);
const bot = new Bot(sim, skill, 70 + section);

// Anything the sampled hops never reach is either decoration or a mistake.
const reached = new Set<number>([floor.id]);
for (let grew = true; grew; ) {
  grew = false;
  for (const id of [...reached]) for (const o of options.get(id) ?? []) {
    const want = o.hop.then >= 0 ? o.hop.then : o.hop.to;
    for (const n of [want, o.hop.to]) if (!reached.has(n)) {
      reached.add(n);
      grew = true;
    }
  }
}
const missed = plats.filter((p) => !reached.has(p.id));
if (missed.length) {
  console.log(`S${section + 1} ${skill.name}: never reached:`, missed.map((p) => `${p.look}@${Math.round(p.x)},${Math.round(sec.floor - p.y)}`).join(' '));
  if (!reached.has(goal.id)) process.exit(1);
}

const stuck = new Map<string, number>();
const spots = new Map<string, { n: number; px: number }>();
const times: number[] = [];
const falls: number[] = [];
for (let r = 0; r < runs; r++) {
  bot.place(floor.id);
  let t = 0;
  let fell = 0;
  while (t < 900) {
    const at = laneOf(level.plats, sim.egg.ground);
    const o = best.get(at);
    if (at === goal.id || sim.egg.y <= sec.top + 0.5) break;
    if (!o) {
      // Standing somewhere unplanned (for example mid-crumble): hop to anything.
      bot.place(at >= 0 ? at : floor.id);
      if (!best.get(at)) {
        const p = level.plats[at];
        const key = p ? `${p.look}@${Math.round(p.x)},${Math.round(sec.floor - p.y)}` : 'air';
        stuck.set(key, (stuck.get(key) ?? 0) + 1);
        t = 900;
        break;
      }
      continue;
    }
    const y = sim.egg.y;
    const res = bot.hop(o.hop);
    t += res.time;
    if (sim.egg.y - y > 56) {
      fell++;
      const p = level.plats[at]!;
      const key = `${p.look}@${Math.round(p.x)},${Math.round(sec.floor - p.y)}`;
      const spot = spots.get(key) ?? { n: 0, px: 0 };
      spot.n++;
      spot.px += sim.egg.y - y;
      spots.set(key, spot);
    }
  }
  times.push(t);
  falls.push(fell);
}
times.sort((a, b) => a - b);
const q = (f: number): string => times[Math.min(times.length - 1, Math.floor(f * times.length))]!.toFixed(0);
const inTime = times.filter((t) => t <= 180).length / runs;
console.log(
  `S${section + 1} ${skill.name.padEnd(6)}  first-try inside 3:00 ${(inTime * 100).toFixed(0).padStart(3)}%   ` +
  `fastest ${q(0)}s  median ${q(0.5)}s  p90 ${q(0.9)}s   falls/run ${(falls.reduce((a, b) => a + b, 0) / runs).toFixed(1)}`,
);

if (stuck.size) console.log('  stuck on', [...stuck].map(([k, n]) => `${k} x${n}`).join('  '));
console.log('  falls from', [...spots].sort((a, b) => b[1].n - a[1].n).slice(0, 7).map(([k, v]) => `${k} x${v.n} (-${Math.round(v.px / v.n)}px)`).join('  '));

if (verbose) {
  const h = (id: number): number => sec.floor - level.plats[id]!.y;
  let at = floor.id;
  const seen = new Set<number>();
  while (at !== goal.id && !seen.has(at)) {
    seen.add(at);
    const o = best.get(at);
    if (!o) { console.log(`  STUCK at ${level.plats[at]!.look} h=${h(at)}`); break; }
    const want = o.hop.then >= 0 ? o.hop.then : o.hop.to;
    const hit = o.ends.get(want)!;
    const p = level.plats[at]!;
    console.log(`  ${p.look.padEnd(8)} x${String(Math.round(p.x)).padStart(4)} h${String(Math.round(h(at))).padStart(5)} -> ${level.plats[want]!.look.padEnd(8)} h${String(Math.round(h(want))).padStart(5)} ${o.hop.shaft ? 'KICK ' : o.hop.then >= 0 ? 'BOUNCE ' : ''}${((hit.n / o.n) * 100).toFixed(0)}%  ${(hit.time / hit.n).toFixed(2)}s`);
    at = want;
  }
}
