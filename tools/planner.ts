/**
 * Works out a sensible way up a section for a given level of skill: sample every plausible hop, note
 * where it ends and how long it takes, then solve for the choice that gets home soonest on average.
 *
 * Those first estimates are rough. Picking the best of them favours the lucky ones, and they start from
 * anywhere on a platform, which on a long ride is nothing like where the egg really boards. So the route
 * is then climbed for real, the hops on it and their rivals are practised again from the exact moments
 * the egg arrived, and the route is chosen again, until it stops changing. Of all the routes rehearsed,
 * the one that was quickest in practice wins.
 */
import type { Plat, Section } from '../src/game/level/types.ts';
import type { Sim, SimSnapshot } from '../src/game/sim.ts';
import { Bot, findShafts, hopsFrom, laneOf } from './bot.ts';
import type { Hop, Outcome, Skill } from './bot.ts';

/** Where a hop ended up, how often, and the total time taken. */
export type Ends = Map<number, { n: number; time: number }>;

export interface Option {
  hop: Hop;
  ends: Ends;
  n: number;
}

export interface Plan {
  sec: Section;
  plats: Plat[];
  floor: Plat;
  goal: Plat;
  options: Map<number, Option[]>;
  /** The same options with the soonest home first. */
  ranked: Map<number, Option[]>;
  best: Map<number, Option>;
}

/** Seconds. More than the worst climb takes even somebody clumsy, or the robot would rather not set off. */
const HOPELESS = 6000;
/** Tries before writing a hop off as impossible, and before trusting one enough to put it on the route. */
const DOUBT = 10;
const SURE = 60;
/** Options per platform worth being sure about, climbs per rehearsal, and seconds before a climb is abandoned. */
const RIVALS = 3;
const CLIMBS = 20;
const PLAYOFF = 80;
const PATIENT = 400;
/** Rounds of rehearsal before settling for the best climb so far. */
const ROUNDS = 15;
/** Times to wait in vain for the same hop before trying a different one. */
const PATIENCE = 2;

export function planSection(sim: Sim, section: number, skill: Skill, samples: number, seed = 0): Plan {
  const work = planning(sim, section, skill, samples, seed);
  for (;;) {
    const { done, value } = work.next();
    if (done) return value;
  }
}

/** The same, handing back control every so often: this takes many seconds, and a page has to stay awake. */
export function* planning(sim: Sim, section: number, skill: Skill, samples: number, seed = 0): Generator<void, Plan> {
  const { level } = sim;
  const sec = level.sections[section]!;
  const plats = level.plats.filter(
    (p) => p.look !== 'edge' && laneOf(level.plats, p.id) === p.id && ((p.section === section && !(p.look === 'floor' && p.goal >= section)) || p.goal === section),
  );
  const floor = plats.find((p) => p.look === 'floor' && p.y === sec.floor)!;
  const goal = plats.find((p) => p.goal === section)!;
  const shafts = findShafts(sim);
  const bot = new Bot(sim, skill, 7 + section + 1000 * seed);

  const practise = (a: Plat, o: Option, tries: number, from: readonly SimSnapshot[] = []): void => {
    const want = o.hop.then >= 0 ? o.hop.then : o.hop.to;
    for (let i = 0; i < tries; i++) {
      if (i >= Math.max(DOUBT, tries >> 1) && !o.ends.has(want)) break;
      if (from.length) bot.resume(from[i % from.length]!);
      else bot.place(a.id);
      if (laneOf(level.plats, sim.egg.ground) !== a.id) continue;
      const r = bot.hop(o.hop);
      note(o.ends, landing(sim, { sec, goal }, r.on), r.time + dropped(sim, sec, skill));
      o.n++;
    }
  };

  const options = new Map<number, Option[]>();
  for (const a of plats) {
    if (a === goal || a.kind === 'bounce') continue;
    const list: Option[] = [];
    for (const hop of hopsFrom(a, plats, shafts, level.updrafts)) {
      const o: Option = { hop, ends: new Map(), n: 0 };
      practise(a, o, Math.max(samples, DOUBT));
      if (o.ends.has(hop.then >= 0 ? hop.then : hop.to)) list.push(o);
      yield;
    }
    options.set(a.id, list);
  }

  if (!reachable(floor, options).has(goal.id)) {
    // Nothing to rehearse: no hop anybody tried leads to the top.
    const ranked = solve(plats, goal, options);
    return { sec, plats, floor, goal, options, ranked, best: new Map([...ranked].flatMap(([id, list]) => (list[0] ? [[id, list[0]]] : []))) };
  }

  const known = new Set<Option>();
  const tried: { plan: Plan; mean: number }[] = [];
  let route = '';
  for (let round = 0; ; round++) {
    const ranked = solve(plats, goal, options);
    const best = new Map<number, Option>();
    for (const [id, list] of ranked) if (list[0]) best.set(id, list[0]);
    const plan: Plan = { sec, plats, floor, goal, options, ranked, best };

    const { mean, arrivals, lived } = yield* rehearse(bot, plan);
    tried.push({ plan, mean });
    const was = route;
    route = [...arrivals.keys()].map((id) => `${id}:${options.get(id)?.indexOf(best.get(id)!)}`).sort().join();

    // What happened on a real climb beats any amount of practice.
    for (const [o, ends] of lived) {
      const n = [...ends.values()].reduce((sum, e) => sum + e.n, 0);
      if (n < DOUBT) continue;
      o.ends = ends;
      o.n = n;
      known.add(o);
    }
    let vague = false;
    for (const [id, from] of arrivals) {
      for (const o of (ranked.get(id) ?? []).slice(0, RIVALS)) {
        if (known.has(o)) continue;
        known.add(o);
        vague = true;
        o.ends = new Map();
        o.n = 0;
        practise(level.plats[id]!, o, SURE, from);
        yield;
      }
    }
    if ((!vague && route === was) || round >= ROUNDS) break;
  }

  // A few climbs can flatter a route, so the best few get a longer play-off.
  let champion = tried[0]!.plan;
  let record = Infinity;
  for (const { plan } of tried.sort((a, b) => a.mean - b.mean).slice(0, RIVALS)) {
    const { mean } = yield* rehearse(bot, plan, PLAYOFF);
    if (mean < record) {
      record = mean;
      champion = plan;
    }
  }
  return champion;
}

/** Every platform there is some way to get to from `floor`, going by the hops that worked at least once. */
export function reachable(floor: Plat, options: ReadonlyMap<number, readonly Option[]>): Set<number> {
  const reached = new Set<number>([floor.id]);
  // Those added along the way get their turn too.
  for (const id of reached) for (const { hop } of options.get(id) ?? []) {
    reached.add(hop.to);
    if (hop.then >= 0) reached.add(hop.then);
  }
  return reached;
}

/** Climb the section by the plan a few times, noting how each hop on the way began and ended. */
function* rehearse(bot: Bot, plan: Plan, climbs = CLIMBS): Generator<void, { mean: number; arrivals: Map<number, SimSnapshot[]>; lived: Map<Option, Ends> }> {
  const { sim } = bot;
  const arrivals = new Map<number, SimSnapshot[]>();
  const lived = new Map<Option, Ends>();
  let total = 0;
  for (let i = 0; i < climbs; i++) {
    bot.place(plan.floor.id);
    const climber = new Climber(bot, plan);
    let t = 0;
    while (t < PATIENT && sim.egg.y > plan.sec.top + 0.5) {
      const at = laneOf(sim.level.plats, sim.egg.ground);
      const list = arrivals.get(at) ?? [];
      arrivals.set(at, list);
      if (list.length < SURE) list.push(sim.save());
      const o = climber.next();
      const r = climber.hop();
      if (!o || !r) {
        t = PATIENT;
        break;
      }
      t += r.time;
      const ends = lived.get(o) ?? new Map();
      lived.set(o, ends);
      note(ends, landing(sim, plan, r.on), r.time + dropped(sim, plan.sec, bot.skill));
      t += climber.recover();
    }
    total += Math.min(t, PATIENT);
    yield;
  }
  return { mean: total / climbs, arrivals, lived };
}

function note(ends: Ends, on: number, time: number): void {
  const end = ends.get(on) ?? { n: 0, time: 0 };
  end.n++;
  end.time += time;
  ends.set(on, end);
}

/**
 * Seconds to climb back after missing the boards at the foot of a climb and landing in the one below. The plan only
 * knows one climb, so the rest of the way back is counted at the usual pace.
 */
export const dropped = (sim: Sim, sec: Section, skill: Skill): number => Math.max(0, sim.egg.y - sec.floor - 1) * skill.pace;

/** A bounce can carry the egg past the finish line to something in the next section. That is a win. */
function landing(sim: Sim, { sec, goal }: Pick<Plan, 'sec' | 'goal'>, on: number): number {
  if (sim.egg.y > sec.floor + 1) return sim.level.plats.find((p) => p.look === 'floor' && p.y === sec.floor)!.id;
  return on >= 0 && sim.egg.y <= sec.top + 0.5 ? goal.id : laneOf(sim.level.plats, on);
}

/** Every platform's options, soonest home first. */
function solve(plats: readonly Plat[], goal: Plat, options: Map<number, Option[]>): Map<number, Option[]> {
  const cost = new Map<number, number>(plats.map((p) => [p.id, p === goal ? 0 : HOPELESS]));
  const value = (o: Option): number => {
    let v = 0;
    if (o.n === 0) return HOPELESS;
    for (const [on, e] of o.ends) v += (e.time + e.n * (cost.get(on) ?? HOPELESS)) / o.n;
    return v;
  };
  for (let k = 0; k < 1500; k++) {
    for (const [id, list] of options) cost.set(id, list.reduce((c, o) => Math.min(c, value(o)), HOPELESS));
  }
  return new Map([...options].map(([id, list]) => {
    const worth = new Map(list.map((o) => [o, value(o)]));
    return [id, [...list].sort((a, b) => worth.get(a)! - worth.get(b)!)];
  }));
}

/** Follows a plan, and changes its mind about a hop that never comes good. */
export class Climber {
  readonly bot: Bot;
  readonly plan: Plan;
  private at = -1;
  private waits = 0;

  constructor(bot: Bot, plan: Plan) {
    this.bot = bot;
    this.plan = plan;
  }

  /** What it means to try from here. */
  next(): Option | undefined {
    const at = laneOf(this.bot.sim.level.plats, this.bot.sim.egg.ground);
    if (at !== this.at) this.waits = 0;
    this.at = at;
    return this.plan.ranked.get(at)?.[Math.floor(this.waits / PATIENCE)];
  }

  /** After a fall into the climb below: start again from the boards, and say how long the way back would have taken. */
  recover(): number {
    const { sim, skill } = this.bot;
    const cost = dropped(sim, this.plan.sec, skill);
    if (cost) this.bot.place(this.plan.floor.id);
    return cost;
  }

  /** One hop. Null means there is nothing left to try from here: the robot is stuck, not slow. */
  hop(): Outcome | null {
    const o = this.next();
    if (!o) return null;
    const r = this.bot.hop(o.hop);
    this.waits = r.gaveUp ? this.waits + 1 : 0;
    return r;
  }
}
