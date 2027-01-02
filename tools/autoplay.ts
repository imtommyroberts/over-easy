/**
 * A robot plays the real game, dialogue and all, from the title screen to the dance.
 *   node tools/autoplay.ts [expert|decent|novice] [seed] [tape.json]
 * The tape is one number per tick (1 left, 2 right, 4 jump held, 8 jump pressed) and replays exactly.
 */
import { writeFileSync } from 'node:fs';
import { buildLevel } from '../src/game/level/index.ts';
import { Sim } from '../src/game/sim.ts';
import type { Controls, SimEvent } from '../src/game/sim.ts';
import type { Game } from '../src/game/game.ts';
import { Bot, SKILLS } from './bot.ts';
import type { Skill } from './bot.ts';
import { Climber, planSection } from './planner.ts';
import { press, quiet, still } from './shot.ts';

export interface Playthrough {
  game: Game;
  tape: number[];
  /** What the clock said on reaching the town, the sky and the nest. */
  times: number[];
  /** Everything said to the player, in order. */
  heard: string[];
  modes: string[];
}

export function autoplay(skill: Skill, seed = 1, samples = 10, idle = 6, level = buildLevel()): Playthrough {
  const plans = [0, 1, 2].map((i) => planSection(new Sim(level), i, skill, samples));
  const game = quiet(undefined, level);
  const { sim } = game;
  const out: Playthrough = { game, tape: [], times: [], heard: [], modes: [game.mode] };

  let log: SimEvent[] = [];
  const step = sim.step.bind(sim);
  sim.step = (c) => {
    const n = sim.events.length;
    step(c);
    log.push(...sim.events.slice(n));
  };
  const drive = (c: Controls): SimEvent[] => {
    log = [];
    out.tape.push((c.x < 0 ? 1 : c.x > 0 ? 2 : 0) | (c.jump ? 4 : 0) | (c.pressed ? 8 : 0));
    game.update(c);
    if (out.modes[out.modes.length - 1] !== game.mode) out.modes.push(game.mode);
    const said = game.saying;
    if (said && out.heard[out.heard.length - 1] !== said) out.heard.push(said);
    for (const e of log) if (e.kind === 'goal') out.times.push(sim.clock);
    return log;
  };
  const bot = new Bot(sim, skill, seed);
  bot.drive = drive;
  const climbers = plans.map((p) => new Climber(bot, p));
  const wait = (seconds: number): void => {
    for (let i = 0; i < seconds * 120; i++) drive(still);
  };

  wait(idle);
  drive(press);
  for (let ticks = 0; game.mode !== 'ending' && ticks < 120 * 3600; ) {
    if (game.mode === 'play') {
      // Whichever climb it is standing in, which after a bad fall is not always the highest it has reached.
      const at = sim.level.plats[sim.egg.ground];
      if (!at || !climbers[at.look === 'floor' ? at.goal + 1 : at.section]!.hop()) drive(still);
    } else drive(game.mode === 'talk' && out.tape.length % 80 === 0 ? press : still);
    ticks = out.tape.length;
  }
  for (let i = 0; i < 120 * 14; i++) drive(i % 100 === 50 && game.mode === 'talk' ? press : still);
  return out;
}

if (process.argv[1]?.endsWith('autoplay.ts')) {
  const [, , name = 'expert', seed = '1', path] = process.argv;
  const r = autoplay(SKILLS[name]!, Number(seed));
  console.log(`${name}: ${(r.tape.length / 120).toFixed(0)}s of play, climbs ${r.times.map((s) => s.toFixed(0)).join(' / ')}s, falls ${r.game.save.falls}`);
  console.log(r.modes.join(' > '));
  console.log(r.heard.map((h) => `  "${h}"`).join('\n'));
  if (path) writeFileSync(path, JSON.stringify(r.tape));
}
