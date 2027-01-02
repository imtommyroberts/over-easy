/** The rules: one climb in three parts, somebody to meet at the start of each, and nothing to catch a bad fall. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { autoplay } from '../tools/autoplay.ts';
import { SKILLS } from '../tools/bot.ts';
import { press, quiet as silent, run, still } from '../tools/shot.ts';
import { emptySave, Game, readSave } from '../src/game/game.ts';
import type { Save } from '../src/game/game.ts';
import { cornerButtonAt } from '../src/game/hud.ts';
import { introLines } from '../src/game/script.ts';
import { MUTE_KEYS, savedMutes } from '../src/game/sound.ts';
import type { Muted } from '../src/game/sound.ts';
import type { Plat } from '../src/game/level/types.ts';
import type { Climb } from '../src/game/board.ts';
import { isYours, lines, turnPage } from '../src/game/script.ts';
import { course } from './course.ts';

const quiet = (save?: Save): Game => silent(save, course());

/** Opens the game as a browser would, with storage that outlives each visit. */
function browser(first: Partial<Save> = {}): { kept: Save; open(): Game } {
  const b = {
    kept: { ...emptySave(), ...first },
    open: () => new Game({
      play() {}, chirp() {}, tune() {}, wind() {},
      load: () => readSave(structuredClone(b.kept)),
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

test('there are three parts to it', () => {
  const g = quiet();
  assert.equal(g.level.sections.length, 3);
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
  assert.equal([...seen].filter((p) => p.includes('/Running/')).length, 4);
  g.update(press);
  g.update(still);
  assert.match(g.actor.act!.pose, /Idle/);
  const after: string[] = [];
  for (let i = 0; i < 120 * 10 && g.mode !== 'talk'; i++) {
    g.update(still);
    const pose = g.actor.act?.pose.replace(/ \d$/, '');
    if (pose && pose !== after.at(-1)) after.push(pose);
  }
  assert.deepEqual(after.map((p) => p.split('/')[2]), ['Idle', 'Crouched', 'Up', 'Diving', 'Stuck']);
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
  assert.equal(g.sim.clock, 0);
  g.update(press);
  run(g, 10);
  assert.ok(Math.abs(g.sim.clock - 10) < 0.05, `clock ${g.sim.clock}`);
  assert.ok(Math.abs(g.save.time - 10) < 0.05, `total ${g.save.time}`);
});

test('there is no time limit', () => {
  const g = ready(1);
  g.update(press);
  run(g, 0.2);
  g.sim.clock = 3600;
  run(g, 5);
  assert.equal(g.mode, 'play');
  assert.ok(g.sim.clock > 3604);
});

/** Lets go of the player at a height above the floor of a part of the climb. */
function letGo(g: Game, section: number, x: number, up: number): void {
  const y = g.level.sections[section]!.floor - up;
  Object.assign(g.sim.egg, { x, y, vx: 0, vy: 0, ground: -1, peak: y, lastGround: y });
}

test('a bad fall goes past the start of the town and the sky, and what is below is as it was', () => {
  for (const section of [1, 2]) {
    const g = ready(section);
    g.update(press);
    const e = g.sim.egg;
    const { floor } = g.level.sections[section]!;
    letGo(g, section, 16, 8);
    run(g, 6);
    assert.ok(e.ground >= 0 && e.y > floor + 50, `stopped ${Math.round(e.y - floor)} below`);
    assert.equal(g.mode, 'play');
    // The boards themselves still catch whoever lands on them.
    letGo(g, section, g.level.sections[section]!.spawnX, 10);
    run(g, 2);
    assert.equal(e.y, floor);
  }
});

test('whoever is at the start of a part says their piece once, however often the player falls back below it', () => {
  const g = ready(0);
  g.update(press);
  finish(g);
  assert.equal(g.save.section, 1);
  for (let i = 0; i < 120 * 30 && g.mode !== 'play'; i++) g.update(i % 40 === 0 ? press : still);
  g.update(press);
  letGo(g, 1, 16, 8);
  run(g, 6);
  const low = g.save.time;
  letGo(g, 1, 160, 10);
  run(g, 3);
  assert.equal(g.sim.egg.y, g.level.sections[1]!.floor);
  assert.deepEqual([g.mode, g.saying], ['play', null]);
  assert.ok(g.save.time > low + 2, 'and the time carries on');
});

test('the colours go by where the player is', () => {
  const g = ready(1);
  const tint = (): string => String(Reflect.get(g, 'pal'));
  const town = tint();
  g.update(press);
  letGo(g, 1, 16, 8);
  run(g, 6);
  const woods = tint();
  assert.notEqual(woods, town);
  letGo(g, 1, 160, 10);
  run(g, 1);
  assert.equal(tint(), town);
});

test('each of the three is a conversation, and the player has only dots to say', () => {
  for (const id of ['The owl/First meeting', 'The mayor/Welcome', 'The rooster/After crowing'] as const) {
    const said = lines(id);
    assert.ok(said.some(isYours) && !said.every(isYours), id);
  }
  const g = quiet();
  run(g, 1);
  g.update(press);
  const sides = new Set<string>();
  for (let i = 0; i < 120 * 60 && g.mode !== 'play'; i++) {
    g.update(i % 40 === 0 && g.mode === 'talk' ? press : still);
    if (g.saying) sides.add(isYours(g.saying) ? 'you' : 'owl');
  }
  assert.equal(sides.size, 2);
});

test('nobody says anything during the climb', () => {
  const level = course();
  for (const b of level.birds) {
    const g = quiet();
    g.startAt(level.sections.findIndex((q) => b.y <= q.floor && b.y > q.top), b.x, b.y - 1);
    run(g, 2);
    assert.equal(g.saying, null);
  }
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
  assert.ok(next.sim.clock > g.sim.clock);
});

for (const section of [0, 1]) {
  test(`leaving while somebody is talking keeps what was reached, part ${section + 2}`, () => {
    const b = browser({ section });
    const g = ready(section, b.open());
    g.update(press);
    run(g, 0.5);
    finish(g);
    assert.equal(b.kept.section, section + 1);
    assert.ok(b.kept.time > 0.4);
    const again = b.open();
    run(again, 1);
    again.update(press);
    again.paused = false;
    run(again, 1);
    assert.equal(again.sim.section, section + 1);
    assert.equal(again.sim.egg.y, again.level.sections[section + 1]!.floor, 'on the boards');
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

test('time and jumps are counted across visits, and reach the card at the end', () => {
  const b = browser({ section: 2, time: 100, jumps: 40 });
  let g = ready(2, b.open());
  g.update(press);
  run(g, 1.5);
  g.keep();
  g = b.open();
  run(g, 1);
  g.update(press);
  g.paused = false;
  assert.equal(g.save.jumps, 41);
  finish(g);
  for (let i = 0; i < 120 * 60 && !g.finale; i++) g.update(i % 40 === 0 ? press : still);
  const added: Climb[] = [];
  Object.assign(g.finale!, { page: 'name', board: { add: async (_: string, c: Climb) => (added.push(c), 'away') }, text: 'Wren' });
  g.finale!.submit();
  assert.equal(added[0]!.jumps, 41);
  assert.ok(added[0]!.seconds > 101.4);
});

test('a climb kept from when there were three separate ones carries on', () => {
  const parts = [{ seconds: 60, jumps: 50 }, { seconds: 40, jumps: 30 }, { seconds: 0, jumps: 0 }];
  const { jumps: _, ...old } = { ...emptySave(), section: 1, time: 100 };
  assert.equal(readSave({ ...old, parts }).jumps, 80);
  assert.ok(!('parts' in readSave({ ...old, parts })));
  // Begun before jumps were counted: it says so, instead of giving too few.
  assert.equal(readSave({ ...old, time: 300, parts }).jumps, null);
  assert.equal(readSave(old).jumps, null);
  assert.equal(readSave({}).jumps, 0);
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

test('a climb on a level that has since changed goes back to the last boards reached', () => {
  const b = browser({ section: 1 });
  const g = ready(1, b.open());
  g.update(press);
  run(g, 5);
  g.keep();
  b.kept.climb!.level = 'older';
  const again = ready(1, b.open());
  assert.equal(again.sim.clock, 0);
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

test('the whole game can be finished by something with no idea what a bird is', () => {
  const r = autoplay(SKILLS.expert!, 1, 10, 6, course());
  assert.equal(r.game.mode, 'ending');
  assert.equal(r.times.length, 3);
  assert.ok(Math.abs(r.times[2]! - r.game.save.time) < 0.1, 'one clock all the way up');
  // Compared with the list of texts, because the owner rewrites them in the text editor.
  for (const id of ['The mayor/Welcome', 'The rooster/Before crowing'] as const) assert.ok(r.heard.includes(lines(id)[0]!), `heard ${id}`);
  assert.equal(r.heard.at(-1), lines('The rooster/After crowing').at(-1), 'and nobody speaks after the start of the sky');
});

test('the corner buttons are where they are drawn, and pause is only there mid-climb', () => {
  for (const w of [230, 384, 636]) {
    assert.equal(cornerButtonAt(w, w - 17, 16, true), 'sounds');
    assert.equal(cornerButtonAt(w, w - 43, 16, true), 'music');
    assert.equal(cornerButtonAt(w, w - 69, 16, true), 'pause');
    assert.equal(cornerButtonAt(w, w - 69, 16, false), null);
    assert.equal(cornerButtonAt(w, w / 2 + 25, 16, true), null, 'the middle is not a button');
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
