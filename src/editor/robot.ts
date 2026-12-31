/** Sends the robot that tests the game up an edited climb, a little at a time so the page stays awake. */
import type { Level } from '../game/level/types.ts';
import { Sim } from '../game/sim.ts';
import { SECTION_SECONDS } from '../game/tuning.ts';
import { Bot, SKILLS } from '../../tools/bot.ts';
import { Climber, planning, reachable } from '../../tools/planner.ts';

export type Verdict =
  | { kind: 'fine'; seconds: number }
  /** It gets there, but not always before the clock runs out. */
  | { kind: 'slow'; seconds: number }
  /** The highest place it found a way to. */
  | { kind: 'stuck'; height: number };

const CLIMBS = 8;
const GIVE_UP = 600;
/** How long to hold the page up at a time, in milliseconds. */
const SLICE = 20;

/** Resolves to null if `stop` goes off first. */
export async function tryClimb(level: Level, section: number, stop: AbortSignal): Promise<Verdict | null> {
  const work = attempt(level, section);
  for (;;) {
    const until = performance.now() + SLICE;
    while (performance.now() < until) {
      const { done, value } = work.next();
      if (done) return value;
    }
    await new Promise((r) => setTimeout(r));
    if (stop.aborted) return null;
  }
}

/** The same skill and care as the test that has to pass before a merge. */
function* attempt(level: Level, section: number): Generator<void, Verdict> {
  const sim = new Sim(level);
  const plan = yield* planning(sim, section, SKILLS.expert!, 10);
  const bot = new Bot(sim, SKILLS.expert!, 1);
  const { floor, goal, sec } = plan;

  const reached = reachable(floor, plan.options);
  if (!reached.has(goal.id)) {
    const at = [...reached].map((id) => level.plats[id]!).reduce((a, b) => (b.y < a.y ? b : a));
    return { kind: 'stuck', height: sec.floor - at.y };
  }

  const times: number[] = [];
  let highest = floor;
  for (let i = 0; i < CLIMBS; i++) {
    bot.place(floor.id);
    const climber = new Climber(bot, plan);
    let t = 0;
    while (t < GIVE_UP && sim.egg.y > sec.top + 0.5) {
      const on = level.plats[sim.egg.ground];
      if (on && on.y < highest.y) highest = on;
      const r = climber.hop();
      t = r ? t + r.time : GIVE_UP;
    }
    times.push(t);
    yield;
  }
  times.sort((a, b) => a - b);
  const seconds = times[CLIMBS >> 1]!;
  if (seconds >= GIVE_UP) return { kind: 'stuck', height: sec.floor - highest.y };
  return { kind: times[CLIMBS - 2]! > SECTION_SECONDS ? 'slow' : 'fine', seconds };
}
