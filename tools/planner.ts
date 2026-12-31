/**
 * Works out a sensible way up a section for a given level of skill: sample every plausible hop, note
 * where it ends and how long it takes, then solve for the choice that gets home soonest on average.
 */
import type { Plat, Section } from '../src/game/level/types.ts';
import type { Sim } from '../src/game/sim.ts';
import { Bot, findShafts, hopsFrom, laneOf } from './bot.ts';
import type { Hop, Skill } from './bot.ts';

export interface Option {
  hop: Hop;
  /** Where it ended up, how often, and the total time taken. */
  ends: Map<number, { n: number; time: number }>;
  n: number;
}

export interface Plan {
  sec: Section;
  plats: Plat[];
  floor: Plat;
  goal: Plat;
  options: Map<number, Option[]>;
  best: Map<number, Option>;
}

const HOPELESS = 600;

export function planSection(sim: Sim, section: number, skill: Skill, samples: number): Plan {
  const { level } = sim;
  const sec = level.sections[section]!;
  const plats = level.plats.filter(
    (p) => p.look !== 'edge' && laneOf(level.plats, p.id) === p.id && ((p.section === section && !(p.look === 'floor' && p.goal >= section)) || p.goal === section),
  );
  const floor = plats.find((p) => p.look === 'floor' && p.y === sec.floor)!;
  const goal = plats.find((p) => p.goal === section)!;
  const shafts = findShafts(sim);
  const bot = new Bot(sim, skill, 7 + section);

  const options = new Map<number, Option[]>();
  for (const a of plats) {
    if (a === goal || a.kind === 'bounce') continue;
    const list: Option[] = [];
    for (const hop of hopsFrom(a, plats, shafts, level.updrafts)) {
      const o: Option = { hop, ends: new Map(), n: 0 };
      const want = hop.then >= 0 ? hop.then : hop.to;
      let hits = 0;
      for (let i = 0; i < samples; i++) {
        if (i === samples >> 1 && hits === 0) break;
        bot.place(a.id);
        if (sim.egg.ground !== a.id) continue;
        const r = bot.hop(hop);
        const on = laneOf(level.plats, r.on);
        if (on === want) hits++;
        const end = o.ends.get(on) ?? { n: 0, time: 0 };
        end.n++;
        end.time += r.time;
        o.ends.set(on, end);
        o.n++;
      }
      if (hits > 0) list.push(o);
    }
    options.set(a.id, list);
  }

  const cost = new Map<number, number>(plats.map((p) => [p.id, p === goal ? 0 : HOPELESS]));
  const best = new Map<number, Option>();
  for (let k = 0; k < 400; k++) {
    for (const [id, list] of options) {
      let c = HOPELESS;
      for (const o of list) {
        let v = 0;
        for (const [on, e] of o.ends) v += (e.time + e.n * (cost.get(on) ?? (level.plats[on] && level.plats[on]!.y < sec.top ? 0 : HOPELESS))) / o.n;
        if (v < c) {
          c = v;
          best.set(id, o);
        }
      }
      cost.set(id, c);
    }
  }
  return { sec, plats, floor, goal, options, best };
}
