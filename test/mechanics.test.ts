/** One new thing per third of each climb. Each has a rule the player is told, so each rule is checked. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Hazard, Plat } from '../src/game/level/types.ts';
import { beatAt, brewing, gale, Sim, threat, windAt } from '../src/game/sim.ts';
import type { Controls, SimEvent } from '../src/game/sim.ts';
import { DT, WIND } from '../src/game/tuning.ts';
import { course } from './course.ts';

const idle: Controls = { x: 0, jump: false, pressed: false };

/** An egg standing on `p`, `along` of the way across it (0 to 1). */
function on(find: (p: Plat) => boolean, along = 0.5): { sim: Sim; p: Plat } {
  const sim = new Sim(course());
  const p = sim.level.plats.find(find)!;
  put(sim, p, along);
  return { sim, p };
}
function put(sim: Sim, p: Plat, along: number): void {
  sim.section = p.section;
  const busy = (): boolean => sim.level.hazards.some((h) => h.beat && threat(h, sim.t) >= 0 && Math.abs(h.y + h.drop - p.y) < 40);
  for (let i = 0; i < 1200 && (sim.gone[p.id] || busy()); i++) sim.step(idle);
  const e = sim.egg;
  e.x = sim.px[p.id]! + p.w * along;
  e.y = sim.topAt(p, e.x) - 0.5;
  e.vx = e.vy = e.lock = 0;
  e.mercy = 0.05;
  e.ground = -1;
  e.peak = e.lastGround = e.y;
  for (let i = 0; i < 10 && e.ground !== p.id; i++) sim.step(idle);
  assert.equal(e.ground, p.id, `standing on the ${p.look}`);
  sim.events.length = 0;
}
function wait(sim: Sim, seconds: number, done: (e: SimEvent) => boolean = () => false): number {
  for (let t = 0; t < seconds; t += DT) {
    sim.step(idle);
    if (sim.events.splice(0).some(done)) return t;
  }
  return -1;
}
const ouch = (e: SimEvent): boolean => e.kind === 'ouch';
const hazard = (look: Hazard['look']) => (h: Hazard): boolean => h.look === look;

test('a sapling sinks under you, and springs back', () => {
  const { sim, p } = on((q) => q.look === 'sapling', 0.1);
  const y = sim.egg.y;
  wait(sim, 1.5);
  assert.ok(sim.egg.y - y > 8, `sank ${sim.egg.y - y}`);
  sim.egg.x = 160;
  sim.egg.y -= 40;
  sim.egg.ground = -1;
  wait(sim, 1);
  assert.equal(sim.dip[p.id], 0);
});

test('brambles knock you away, once, without hurting your progress', () => {
  const sim = new Sim(course());
  const h = sim.level.hazards.find(hazard('bramble'))!;
  const p = sim.level.plats.find((q) => q.y === h.y + h.h && h.x >= q.x && h.x < q.x + q.w)!;
  put(sim, p, 0.95);
  let hits = 0;
  for (let i = 0; i < 60; i++) {
    sim.step({ x: -1, jump: false, pressed: false });
    hits += sim.events.splice(0).filter(ouch).length;
  }
  assert.equal(hits, 1);
  assert.ok(sim.egg.x > h.x, 'pushed back the way it came');
  assert.equal(sim.section, 0);
});

for (const look of ['acorn', 'spark', 'cuckoo'] as const) {
  test(`${look}: harmless between beats, and there is time to get out of the way`, () => {
    const sim = new Sim(course());
    for (const h of sim.level.hazards.filter(hazard(look))) {
      const quiet = (1 - h.beat!.on) * h.beat!.period;
      assert.ok(quiet > 1.4, `${quiet.toFixed(2)}s of peace`);
      const top = h.y + h.h + h.drop;
      const p = sim.level.plats.find((q) => q.section === h.section && h.x + h.w > q.x && h.x < q.x + q.w && q.y >= top - 1 && q.y < top + 8)!;
      assert.ok(p, 'it is aimed at somewhere you can stand');
      put(sim, p, (h.x + h.w / 2 - p.x) / p.w);
        const at = wait(sim, h.beat!.period + 0.1, ouch);
      if (p.kind !== 'crumble') assert.ok(at >= 0, `${look} never went off`);
      assert.ok(at < 0 || threat(h, sim.t) >= 0, 'only while it is live');
    }
  });
}

test('a running line carries you along; an ordinary one does not', () => {
  const still = on((q) => q.look === 'washing' && !q.run);
  const x = still.sim.egg.x;
  wait(still.sim, 0.5);
  assert.ok(Math.abs(still.sim.egg.x - x) < 0.01);
  const { sim, p } = on((q) => q.look === 'washing' && q.run !== 0);
  const from = sim.egg.x;
  wait(sim, 0.5);
  assert.ok(Math.abs(sim.egg.x - from - p.run * 0.5) < 1.5, `moved ${sim.egg.x - from}`);
});

test('a shutter holds until its beat is up, then drops you', () => {
  const { sim, p } = on((q) => q.kind === 'timed');
  while (sim.egg.ground === p.id) {
    assert.ok(beatAt(p.beat!, sim.t) < p.beat!.on);
    sim.step(idle);
  }
  assert.ok(sim.gone[p.id]);
});

test('warm air lifts a jumping egg further than any jump', () => {
  const sim = new Sim(course());
  for (const u of sim.level.updrafts) {
    const e = sim.egg;
    sim.section = 2;
    e.x = (u.x0 + u.x1) / 2;
    e.y = u.y1 - 4;
    e.vx = e.vy = 0;
    e.ground = -1;
    let top = e.y;
    for (let i = 0; i < 240; i++) {
      sim.step(idle);
      e.x = (u.x0 + u.x1) / 2;
      top = Math.min(top, e.y);
    }
    assert.ok(top < u.y0 + 2 && top > u.y0 - 12, 'to the top of the shaft and no higher');
  }
});

test('the wind keeps time: calm, then a warning, then a gust, wherever the egg is', () => {
  const { winds } = course();
  for (const w of winds) {
    const middle = (w.y0 + w.y1) / 2;
    let [calm, warned, longest] = [0, 0, 0];
    for (let t = 0; t < w.period * 4; t += DT) {
      const now = gale(w, t);
      // The same everywhere in it, apart from the very top and bottom.
      for (const y of [w.y0 + WIND.edge, middle, w.y1 - WIND.edge]) assert.equal(windAt(winds, y, t), w.force * now);
      assert.equal(windAt(winds, w.y1 + 1, t), 0);
      assert.ok(!(now > 0 && brewing(w, t) > 0), 'never both at once');
      warned = brewing(w, t) > 0 ? warned + DT : 0;
      longest = Math.max(longest, warned);
      if (now === 0 && !warned) calm += DT;
    }
    assert.ok(longest > WIND.warn - 0.05, `only ${longest.toFixed(2)}s of warning`);
    assert.ok(calm / 4 > 1, 'time to go without a worry');
  }
});

test('a feather takes you down, and does not take you back up with it', () => {
  const { sim, p } = on((q) => q.look === 'feather');
  const y = sim.egg.y;
  let highest = y;
  for (let i = 0; i < 120 * p.path!.period!; i++) {
    sim.step(idle);
    highest = Math.min(highest, sim.egg.y);
  }
  assert.ok(sim.egg.y > y + 10);
  assert.ok(highest > y - 1);
});

test('saving and loading puts beats and bends back exactly', () => {
  const { sim } = on((q) => q.look === 'sapling', 0.2);
  wait(sim, 0.4);
  const kept = sim.save();
  const play = (): string => {
    const seen: string[] = [];
    for (let i = 0; i < 600; i++) {
      sim.step({ x: i % 90 < 45 ? 1 : -1, jump: i % 50 < 20, pressed: i % 50 === 0 });
      seen.push(`${sim.egg.x},${sim.egg.y},${sim.events.splice(0).map((e) => e.kind)}`);
    }
    return seen.join();
  };
  const a = play();
  sim.load(kept);
  assert.equal(play(), a);
});
