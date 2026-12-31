/** The robots that measure difficulty: a bad score must mean a hard level, never a confused robot. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildLevel } from '../src/game/level/index.ts';
import { Sim } from '../src/game/sim.ts';
import { Bot, laneOf, SKILLS } from '../tools/bot.ts';
import { Climber, planSection } from '../tools/planner.ts';

test('a crate in the way is something to jump, from either side', () => {
  const sim = new Sim(buildLevel());
  const { plats, sections } = sim.level;
  const floor = plats.find((p) => p.look === 'floor' && p.y === sections[1]!.floor)!;
  const crates = plats.filter((p) => p.look === 'crate');
  assert.equal(crates.length, 2);
  for (const skill of Object.values(SKILLS)) {
    const bot = new Bot(sim, skill, 3);
    for (const crate of crates) for (const x of [60, 250]) for (let i = 0; i < 20; i++) {
      bot.place(floor.id);
      sim.egg.x = x;
      const r = bot.hop({ to: crate.id, then: -1, shaft: null });
      assert.equal(r.gaveUp, false, `${skill.name} never jumped from x ${x} to the crate at ${crate.x}`);
    }
  }
});

// Both of these used to depend on luck: 44% and 2% of runs inside three minutes with these very seeds.
for (const [section, name] of [[1, 'expert'], [2, 'decent']] as const) {
  test(`few samples are enough to climb section ${section + 1} (${name})`, () => {
    const sim = new Sim(buildLevel());
    const plan = planSection(sim, section, SKILLS[name]!, 10, 1);
    const bot = new Bot(sim, SKILLS[name]!, 1070 + section);
    let slow = 0;
    for (let run = 0; run < 30; run++) {
      bot.place(plan.floor.id);
      const climber = new Climber(bot, plan);
      let t = 0;
      while (sim.egg.y > plan.sec.top + 0.5 && t < 900) {
        const r = climber.hop();
        assert.ok(r, `stuck on ${sim.level.plats[laneOf(sim.level.plats, sim.egg.ground)]?.look}`);
        t += r.time;
      }
      if (t > 180) slow++;
    }
    assert.ok(slow <= 1, `${slow} of 30 climbs were over three minutes`);
  });
}
