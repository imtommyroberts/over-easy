/**
 * Measures difficulty: plans a route for one section at one skill level, plays it many times, and
 * reports how long it takes and how often three minutes is enough. The game has no time limit any more, but the
 * share of runs inside three minutes is still a good way to compare one version of a climb with the last.
 *
 *   node tools/playtest.ts <section 0-2> <novice|decent|expert> [samples] [runs] [seed] [-v]
 *
 * Exits with 1, and says why, when the robot got stuck or found no way up: that is a fault in the
 * robot or a hole in the level, and the percentages then say nothing about difficulty.
 */
import { buildLevel } from '../src/game/level/index.ts';
import { Sim } from '../src/game/sim.ts';
import { Bot, laneOf, SKILLS } from './bot.ts';
import { Climber, planSection, reachable } from './planner.ts';

const section = Number(process.argv[2] ?? 0);
const skill = SKILLS[process.argv[3] ?? 'decent']!;
const samples = Number(process.argv[4] ?? 20);
const runs = Number(process.argv[5] ?? 200);
const seed = Number(process.argv[6] ?? 0) || 0;
const verbose = process.argv.includes('-v');

const level = buildLevel();
const sim = new Sim(level);
const plan = planSection(sim, section, skill, samples, seed);
const { sec, plats, floor, goal, options, best } = plan;
const bot = new Bot(sim, skill, 70 + section + 1000 * seed);

// Anything the sampled hops never reach is either decoration or a mistake.
const reached = reachable(floor, options);
const missed = plats.filter((p) => !reached.has(p.id));
if (missed.length) {
  console.log(`S${section + 1} ${skill.name}: never reached:`, missed.map((p) => `${p.look}@${Math.round(p.x)},${Math.round(sec.floor - p.y)}`).join(' '));
  if (!reached.has(goal.id)) {
    const top = plats.filter((p) => reached.has(p.id)).reduce((hi, p) => Math.max(hi, sec.floor - p.y), 0);
    console.log(`  NO WAY UP: no hop tried got higher than about ${Math.round(top)}`);
    process.exit(1);
  }
}

const stuck = new Map<string, number>();
const spots = new Map<string, { n: number; px: number }>();
/** Seconds after which a run counts as never finishing. */
const GIVE_UP = 900;
const times: number[] = [];
const falls: number[] = [];
/** Times it missed the boards and fell into the climb below, and how far. */
const drops: number[] = [];
/** Times something knocked the egg off its feet, over all the runs. */
let knocks = 0;
const { drive } = bot;
bot.drive = (c) => {
  const heard = drive(c);
  for (const e of heard) if (e.kind === 'ouch') knocks++;
  return heard;
};
for (let r = 0; r < runs; r++) {
  bot.place(floor.id);
  const climber = new Climber(bot, plan);
  let t = 0;
  let fell = 0;
  while (t < GIVE_UP) {
    const at = laneOf(level.plats, sim.egg.ground);
    if (at === goal.id || sim.egg.y <= sec.top + 0.5) break;
    const y = sim.egg.y;
    const res = climber.hop();
    if (!res) {
      const p = level.plats[at];
      const key = p ? `${p.look}@${Math.round(p.x)},${Math.round(sec.floor - p.y)}` : 'air';
      stuck.set(key, (stuck.get(key) ?? 0) + 1);
      t = GIVE_UP;
      break;
    }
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
    if (sim.egg.y > sec.floor + 1) drops.push(sim.egg.y - sec.floor);
    t += climber.recover();
  }
  times.push(t);
  falls.push(fell);
}
times.sort((a, b) => a - b);
const q = (f: number): string => times[Math.min(times.length - 1, Math.floor(f * times.length))]!.toFixed(0);
const inTime = times.filter((t) => t <= 180).length / runs;
const never = times.filter((t) => t >= GIVE_UP).length;
// 95% Wilson interval: what the share could really be, given this many runs.
const Z = 1.96;
const mid = (inTime + Z ** 2 / (2 * runs)) / (1 + Z ** 2 / runs);
const half = (Z * Math.sqrt((inTime * (1 - inTime)) / runs + Z ** 2 / (4 * runs ** 2))) / (1 + Z ** 2 / runs);
const pc = (f: number): string => (f * 100).toFixed(0);
console.log(
  `S${section + 1} ${skill.name.padEnd(6)}  first-try inside 3:00 ${pc(inTime).padStart(3)}% (${pc(mid - half)}-${pc(mid + half)})   ` +
  `fastest ${q(0)}s  median ${q(0.5)}s  p90 ${q(0.9)}s   falls/run ${(falls.reduce((a, b) => a + b, 0) / runs).toFixed(1)}   knocks/run ${(knocks / runs).toFixed(1)}`,
);

if (never) console.log(`  never finished: ${never} of ${runs}`);
if (stuck.size) {
  console.log('  ROBOT STUCK, ignore the numbers above. Stuck on', [...stuck].map(([k, n]) => `${k} x${n}`).join('  '));
  process.exitCode = 1;
}
if (drops.length) console.log(`  fell into the climb below: ${(drops.length / runs).toFixed(2)} times a run, by ${Math.round(drops.reduce((a, b) => a + b, 0) / drops.length)} on average and ${Math.round(Math.max(...drops))} at most`);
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
