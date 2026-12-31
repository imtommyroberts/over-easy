/** The rules: three sections, three minutes each, checkpoints, and a very punctual stork. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { autoplay } from '../tools/autoplay.ts';
import { SKILLS } from '../tools/bot.ts';
import { press, quiet, run, still } from '../tools/shot.ts';
import { emptySave } from '../src/game/game.ts';
import type { Game } from '../src/game/game.ts';
import { cornerButtonAt } from '../src/game/hud.ts';
import { SECTION_SECONDS } from '../src/game/tuning.ts';

/** Skip the fall and the talking, and stand ready to climb. */
function ready(section = 0): Game {
  const g = quiet({ ...emptySave(), section });
  run(g, 1);
  g.update(press);
  for (let i = 0; i < 120 * 30 && g.mode !== 'play'; i++) g.update(i % 40 === 0 ? press : still);
  assert.equal(g.mode, 'play');
  return g;
}

test('there are three sections of three minutes', () => {
  const g = quiet();
  assert.equal(g.level.sections.length, 3);
  assert.equal(SECTION_SECONDS, 180);
});

test('a bird introduces the game', () => {
  const g = quiet();
  run(g, 1);
  g.update(press);
  for (let i = 0; i < 120 * 10 && g.mode !== 'talk'; i++) g.update(still);
  assert.equal(g.mode, 'talk');
  assert.match(g.saying!, /Hoo/);
});

test('the clock waits for the first jump, then keeps honest time', () => {
  const g = ready();
  run(g, 3);
  run(g, 0.5, { x: 1, jump: false, pressed: false });
  assert.equal(g.sim.clock, SECTION_SECONDS);
  g.update(press);
  run(g, 10);
  assert.ok(Math.abs(g.sim.clock - (SECTION_SECONDS - 10)) < 0.05, `clock ${g.sim.clock}`);
});

for (const section of [0, 1, 2]) {
  test(`running out of time in section ${section + 1} costs that section only`, () => {
    const g = ready(section);
    const sec = g.level.sections[section]!;
    g.update(press);
    run(g, 0.2);
    const e = g.sim.egg;
    e.y = sec.floor - 900;
    e.x = 100;
    g.sim.clock = 0.05;
    run(g, 0.2);
    assert.equal(g.mode, 'carry');
    for (let i = 0; i < 120 * 8 && g.mode !== 'play'; i++) g.update(still);
    assert.equal(g.mode, 'play', 'the stork let go');
    run(g, 0.6);
    assert.equal(g.sim.section, section);
    assert.equal(g.sim.clock, SECTION_SECONDS);
    assert.ok(Math.abs(g.sim.egg.y - sec.floor) < 1, 'back on the floor of the same section');
    assert.equal(g.save.rides, 1);
  });
}

test('falling costs height but never the checkpoint', () => {
  const g = ready(1);
  g.update(press);
  const e = g.sim.egg;
  e.x = 160;
  e.y = g.level.sections[1]!.floor - 700;
  e.ground = -1;
  run(g, 6);
  assert.equal(g.sim.section, 1);
  assert.ok(e.y <= g.level.sections[1]!.floor + 0.01);
  assert.equal(g.mode, 'play');
});

test('progress survives closing the tab', () => {
  const g = quiet({ ...emptySave(), section: 2 });
  run(g, 1);
  g.update(press);
  for (let i = 0; i < 120 * 30 && g.mode !== 'play'; i++) g.update(i % 40 === 0 ? press : still);
  assert.equal(g.sim.section, 2);
});

test('a climb survives the page being replaced underneath it', () => {
  const g = ready(1);
  g.update(press);
  run(g, 5);
  const kept = JSON.parse(JSON.stringify(g.snapshot()));
  const next = quiet();
  next.thaw(kept);
  assert.equal(next.sim.section, 1);
  assert.equal(next.sim.clock, g.sim.clock);
  assert.ok(next.paused, 'waits for the player to be ready');
  next.paused = false;
  run(next, 1);
  assert.equal(next.mode, 'play');
  assert.ok(next.sim.clock < kept.clock);
});

test('the whole game can be finished, in time, by something with no idea what a bird is', () => {
  const r = autoplay(SKILLS.expert!, 1);
  assert.equal(r.game.mode, 'ending');
  assert.equal(r.spare.length, 3);
  for (const s of r.spare) assert.ok(s > 0, `finished with ${s}s to spare`);
  assert.equal(r.heard.filter((h) => /^Well done/.test(h)).length, 3, 'a bird says well done at every checkpoint');
  assert.match(r.heard[r.heard.length - 1]!, /hatching/);
});

test('the corner buttons are where they are drawn, and pause is only there mid-climb', () => {
  for (const w of [230, 384, 636]) {
    assert.equal(cornerButtonAt(w, w - 17, 16, true), 'mute');
    assert.equal(cornerButtonAt(w, w - 43, 16, true), 'pause');
    assert.equal(cornerButtonAt(w, w - 43, 16, false), null);
    assert.equal(cornerButtonAt(w, w / 2, 16, true), null, 'the clock is not a button');
    assert.equal(cornerButtonAt(w, w - 17, 60, true), null, 'below the buttons is for jumping');
  }
});
