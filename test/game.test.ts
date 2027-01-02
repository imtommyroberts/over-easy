/** The rules: three sections, three minutes each, checkpoints, and a very punctual stork. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { autoplay } from '../tools/autoplay.ts';
import { SKILLS } from '../tools/bot.ts';
import { press, quiet as silent, run, still } from '../tools/shot.ts';
import { emptySave, Game } from '../src/game/game.ts';
import type { Save } from '../src/game/game.ts';
import { cornerButtonAt } from '../src/game/hud.ts';
import { introLines } from '../src/game/script.ts';
import { MUTE_KEYS, savedMutes } from '../src/game/sound.ts';
import type { Muted } from '../src/game/sound.ts';
import type { Plat } from '../src/game/level/types.ts';
import { SECTION_SECONDS } from '../src/game/tuning.ts';
import { jumpsOf } from '../src/game/board.ts';
import type { Climb } from '../src/game/board.ts';
import { lines, turnPage } from '../src/game/script.ts';
import { course } from './course.ts';

const quiet = (save?: Save): Game => silent(save, course());

/** Opens the game as a browser would, with storage that outlives each visit. */
function browser(first: Partial<Save> = {}): { kept: Save; open(): Game } {
  const b = {
    kept: { ...emptySave(), ...first },
    open: () => new Game({
      play() {}, chirp() {}, tune() {}, wind() {},
      load: () => structuredClone(b.kept),
      save: (s) => void (b.kept = JSON.parse(JSON.stringify(s)) as Save),
    }, course()),
  };
  return b;
}

/** Put the egg down on the finish line of the section it is in. */
function finish(g: Game): void {
  const goal = g.level.plats.find((p) => p.goal === g.sim.section)!;
  Object.assign(g.sim.egg, { x: goal.x + goal.w / 2, y: goal.y - 2, vx: 0, vy: 0, ground: -1 });
  for (let i = 0; i < 60 && g.mode === 'play'; i++) g.update(still);
  assert.notEqual(g.mode, 'play', 'reached the goal');
}

/** Skip the fall and the talking, and stand ready to climb. */
function ready(section = 0, g = quiet({ ...emptySave(), section })): Game {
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

test('the bird marches up and down the nest, and looks at you before it dives', () => {
  const g = quiet();
  const seen = new Set<string>();
  const faces = new Set<number>();
  for (let i = 0; i < 120 * 5; i++) {
    g.update(still);
    const { act } = g.actor;
    seen.add(act!.pose);
    faces.add(act!.face);
  }
  assert.deepEqual([...faces].sort(), [-1, 1]);
  assert.equal([...seen].filter((p) => p.includes('/Marching/')).length, 4);
  g.update(press);
  g.update(still);
  assert.match(g.actor.act!.pose, /Turning round/);
  const after: string[] = [];
  for (let i = 0; i < 120 * 10 && g.mode !== 'talk'; i++) {
    g.update(still);
    const pose = g.actor.act?.pose.replace(/ \d$/, '');
    if (pose && pose !== after.at(-1)) after.push(pose);
  }
  assert.deepEqual(after.map((p) => p.split('/')[2]), ['Turning round', 'Ready', 'Leaping', 'Diving', 'Stuck']);
});

test('a bird introduces the game', () => {
  const g = quiet();
  run(g, 1);
  g.update(press);
  for (let i = 0; i < 120 * 10 && g.mode !== 'talk'; i++) g.update(still);
  assert.equal(g.mode, 'talk');
  // Whatever the owner has the owl say these days.
  assert.equal(g.saying, introLines('keys')[0]);
});

test('the owl is the one bird who comes with instructions for turning the page', () => {
  const g = quiet();
  run(g, 1);
  assert.equal(g.prompt, null);
  g.update(press);
  for (let i = 0; i < 120 * 10 && g.mode !== 'talk'; i++) g.update(still);
  assert.equal(g.prompt, turnPage('keys'));
  g.focused = false;
  assert.equal(g.prompt, turnPage('click'));
  g.device = 'touch';
  assert.equal(g.prompt, turnPage('touch'));
  g.device = 'pad';
  assert.equal(g.prompt, turnPage('pad'));
  for (let i = 0; i < 120 * 30 && g.mode === 'talk'; i++) {
    assert.ok(g.prompt, 'on every page');
    g.update(i % 40 === 0 ? press : still);
  }
  assert.equal(g.mode, 'play');
  assert.equal(g.prompt, null);

  finish(g);
  for (let i = 0; i < 120 * 10 && g.mode !== 'talk'; i++) g.update(still);
  assert.equal(g.saying, lines('The mayor/Welcome')[0]);
  assert.equal(g.prompt, null);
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
  const kept = JSON.parse(JSON.stringify(g.snapshot())) as Save;
  const next = quiet();
  next.thaw(kept);
  assert.equal(next.sim.section, 1);
  assert.equal(next.sim.clock, g.sim.clock);
  assert.ok(next.paused, 'waits for the player to be ready');
  next.paused = false;
  run(next, 1);
  assert.equal(next.mode, 'play');
  assert.ok(next.sim.clock < g.sim.clock);
});

for (const section of [0, 1]) {
  test(`leaving while the bird says well done keeps checkpoint ${section + 1}`, () => {
    const b = browser({ section });
    const g = ready(section, b.open());
    g.update(press);
    run(g, 0.5);
    finish(g);
    assert.equal(b.kept.section, section + 1);
    assert.equal(b.kept.climb, null);
    assert.ok(b.kept.time > 0.4);
    assert.equal(ready(section + 1, b.open()).sim.section, section + 1);
  });
}

test('leaving before the bird has danced keeps the finished climb and its best time', () => {
  const b = browser({ section: 2, time: 200, best: 400, falls: 3 });
  const g = ready(2, b.open());
  g.update(press);
  run(g, 0.5);
  finish(g);
  assert.equal(g.mode, 'ending');
  assert.ok(g.save.time > 200.4 && g.save.time < 202, `finished in ${g.save.time}`);
  assert.deepEqual(b.kept, { ...emptySave(), best: g.save.time, met: true });
  g.keep();
  assert.equal(b.kept.section, 0, 'closing the tab does not undo it');
});

test('a slower climb leaves the best time alone', () => {
  const b = browser({ section: 2, time: 500, best: 400 });
  const g = ready(2, b.open());
  g.update(press);
  run(g, 0.5);
  finish(g);
  assert.equal(b.kept.best, 400);
});

test('time and jumps are counted for each climb, across visits, and reach the card at the end', () => {
  const b = browser();
  let g = ready(0, b.open());
  const added: Climb[] = [];
  for (const section of [0, 1, 2]) {
    for (let n = 0; n <= section; n++) {
      g.update(press);
      run(g, 1.5);
    }
    // Close the tab half way up, and come back.
    g.keep();
    g = b.open();
    run(g, 1);
    g.update(press);
    g.paused = false;
    assert.deepEqual(g.save.parts.map((p) => p.jumps), [1, 2, 3].map((n, i) => (i <= section ? n : 0)));
    if (section === 2) g.out.board = { name: 'Wren', look: async () => 'away', add: async (_, c) => (added.push(c), 'away') };
    finish(g);
    if (section < 2) for (let i = 0; i < 120 * 30 && g.mode !== 'play'; i++) g.update(i % 40 === 0 ? press : still);
  }
  for (let i = 0; i < 120 * 60 && !g.finale; i++) g.update(i % 40 === 0 ? press : still);
  g.finale!.page = 'name';
  g.finale!.submit();
  const { parts, seconds } = added[0]!;
  assert.deepEqual(parts!.map((p) => p.jumps), [1, 2, 3]);
  assert.ok(parts!.every((p, i) => p.seconds > 1.4 * (i + 1)), JSON.stringify(parts));
  assert.ok(Math.abs(parts!.reduce((n, p) => n + p.seconds, 0) - seconds) < 1e-6);
  assert.equal(jumpsOf(added[0]!), 6);
});

test('a climb begun before jumps were counted says so, instead of giving too few', () => {
  const g = ready(2, browser({ section: 2, time: 200 }).open());
  g.update(press);
  run(g, 0.5);
  finish(g);
  for (let i = 0; i < 120 * 60 && !g.finale; i++) g.update(i % 40 === 0 ? press : still);
  const added: Climb[] = [];
  Object.assign(g.finale!, { page: 'name', board: { add: async (_: string, c: Climb) => (added.push(c), 'away') }, text: 'Wren' });
  g.finale!.submit();
  assert.equal(added[0]!.parts, null);
});

test('reloading mid-climb gives back the same ledge, the same clock and the same total', () => {
  const b = browser({ section: 1, time: 100 });
  const g = ready(1, b.open());
  g.update(press);
  run(g, 20);
  g.keep();
  const again = b.open();
  assert.ok(again.underway);
  run(again, 1);
  again.update(press);
  assert.equal(again.mode, 'play');
  assert.ok(again.paused, 'waits for the player to be ready');
  assert.deepEqual(again.sim.save(), g.sim.save());
  assert.equal(again.save.time, g.save.time);
  again.paused = false;
  run(again, 1);
  run(g, 1);
  assert.deepEqual(again.sim.save(), g.sim.save(), 'and carries on exactly as it would have');
});

const PERCHES: [string, (p: Plat) => boolean][] = [
  ['a bending branch', (p) => p.kind === 'bend'],
  ['a crumbling ledge', (p) => p.kind === 'crumble'],
  ['a running washing line', (p) => p.run !== 0],
  ['a shutter', (p) => p.kind === 'timed'],
  ['a leaf', (p) => p.path?.kind === 'loop'],
  ['a sinking feather', (p) => p.path?.kind === 'fall'],
];
for (const [name, find] of PERCHES) {
  test(`reloading while standing on ${name} changes nothing`, () => {
    const section = course().plats.find(find)!.section;
    const b = browser({ section });
    const g = ready(section, b.open());
    g.update(press);
    const { sim } = g;
    const p = sim.level.plats.find(find)!;
    const e = sim.egg;
    for (let i = 0; i < 1200 && e.ground !== p.id; i++) {
      if (!sim.gone[p.id]) {
        const x = sim.px[p.id]! + p.w / 2;
        const y = sim.topAt(p, x) - 0.5;
        Object.assign(e, { x, y, vx: 0, vy: 0, ground: -1, peak: y, lastGround: y, mercy: 1 });
      }
      g.update(still);
    }
    run(g, 0.2);
    assert.equal(e.ground, p.id, 'standing on it');
    g.keep();
    const again = b.open();
    run(again, 1);
    again.update(press);
    assert.deepEqual(again.sim.save(), sim.save());
    again.paused = false;
    for (let i = 0; i < 360; i++) {
      const c = { x: i % 90 < 45 ? 1 : -1, jump: i % 100 > 60, pressed: i % 100 === 61 };
      g.update(c);
      again.update(c);
    }
    assert.equal(g.mode, 'play');
    assert.deepEqual(again.sim.save(), sim.save(), 'three seconds later, still in step');
  });
}

test('a tab that dies without warning loses no more than a second', () => {
  const b = browser();
  const g = ready(0, b.open());
  g.update(press);
  run(g, 10.5);
  assert.ok(g.save.time - b.kept.time <= 1.01 && b.kept.time > 9, `kept ${b.kept.time} of ${g.save.time}`);
  assert.ok(b.kept.climb);
});

test('a climb on a level that has since changed goes back to the checkpoint, time included', () => {
  const b = browser({ section: 1 });
  const g = ready(1, b.open());
  g.update(press);
  run(g, 5);
  g.keep();
  b.kept.climb!.level = 'older';
  const again = ready(1, b.open());
  assert.equal(again.sim.clock, SECTION_SECONDS);
  assert.ok(Math.abs(again.save.time - 5) < 0.05);
});

test('starting over forgets the climb but not the best time', () => {
  const b = browser({ section: 1, best: 300, met: true });
  const g = ready(1, b.open());
  g.update(press);
  run(g, 5);
  g.keep();
  const again = b.open();
  run(again, 1);
  again.begin(true);
  assert.equal(again.mode, 'plunge');
  assert.deepEqual(again.save, { ...emptySave(), best: 300, met: true });
});

test('a tab left open does not overwrite a better time from another', () => {
  const b = browser({ section: 1, best: 300 });
  const g = ready(1, b.open());
  g.update(press);
  b.kept.best = 250;
  run(g, 2);
  assert.equal(b.kept.best, 250);
});

test('the whole game can be finished, in time, by something with no idea what a bird is', () => {
  const r = autoplay(SKILLS.expert!, 1, 10, 6, course());
  assert.equal(r.game.mode, 'ending');
  assert.equal(r.spare.length, 3);
  for (const s of r.spare) assert.ok(s > 0, `finished with ${s}s to spare`);
  // Compared with the list of texts, because the owner rewrites them in the text editor.
  for (const id of ['The mayor/Welcome', 'The rooster/Before crowing', 'The stork/Welcome home'] as const) assert.ok(r.heard.includes(lines(id)[0]!), `heard ${id}`);
  assert.equal(r.heard.at(-1), lines('The stork/Welcome home').at(-1));
});

test('the corner buttons are where they are drawn, and pause is only there mid-climb', () => {
  for (const w of [230, 384, 636]) {
    assert.equal(cornerButtonAt(w, w - 17, 16, true), 'sounds');
    assert.equal(cornerButtonAt(w, w - 43, 16, true), 'music');
    assert.equal(cornerButtonAt(w, w - 69, 16, true), 'pause');
    assert.equal(cornerButtonAt(w, w - 69, 16, false), null);
    assert.equal(cornerButtonAt(w, w / 2 + 25, 16, true), null, 'the clock is not a button');
    assert.equal(cornerButtonAt(w, w - 17, 60, true), null, 'below the buttons is for jumping');
  }
});

test('whoever muted the game before music had its own button keeps both halves off until they say otherwise', () => {
  const kept = (saved: Record<string, string>): Muted => savedMutes((key) => saved[key] ?? null);
  assert.deepEqual(kept({}), { music: false, sounds: false });
  assert.deepEqual(kept({ 'over-easy-muted': 'no' }), { music: false, sounds: false });
  assert.deepEqual(kept({ 'over-easy-muted': 'yes' }), { music: true, sounds: true });
  assert.deepEqual(kept({ 'over-easy-muted': 'yes', [MUTE_KEYS.sounds]: 'no' }), { music: true, sounds: false });
  assert.deepEqual(kept({ [MUTE_KEYS.music]: 'yes' }), { music: true, sounds: false });
});
