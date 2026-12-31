/** The jump is the whole game, so its feel is pinned down in numbers. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildLevel } from '../src/game/level/index.ts';
import { Sim } from '../src/game/sim.ts';
import type { Controls } from '../src/game/sim.ts';
import { DT } from '../src/game/tuning.ts';

const idle: Controls = { x: 0, jump: false, pressed: false };

/** A fresh egg, settled on the forest floor. */
function standing(x = 60): Sim {
  const sim = new Sim(buildLevel());
  sim.egg.x = x;
  for (let i = 0; i < 60; i++) sim.step(idle);
  assert.ok(sim.egg.ground >= 0);
  sim.events.length = 0;
  return sim;
}

/** Step until something is true, and complain rather than hang if it never is. */
function until(sim: Sim, c: Controls, done: () => boolean, limit = 600): number {
  let n = 0;
  for (; !done(); n++) {
    assert.ok(n < limit, 'took too long');
    sim.step(c);
  }
  return n;
}

/** Jump, holding the button for `hold` seconds. Returns height reached and time in the air. */
function leap(sim: Sim, hold: number): { height: number; air: number } {
  const y0 = sim.egg.y;
  let top = y0;
  let t = 0;
  for (let i = 0; i < 400; i++) {
    sim.step({ x: 0, jump: t < hold, pressed: i === 0 });
    t += DT;
    top = Math.min(top, sim.egg.y);
    if (i > 5 && sim.egg.ground >= 0) break;
  }
  return { height: y0 - top, air: t };
}

test('a held jump goes much higher than a tap', () => {
  const full = leap(standing(), 1);
  const tap = leap(standing(), 0.02);
  assert.ok(full.height > 44 && full.height < 50, `full jump ${full.height}`);
  assert.ok(tap.height > 14 && tap.height < 24, `tap ${tap.height}`);
  assert.ok(full.air > 0.65 && full.air < 0.8, `air time ${full.air}`);
});

test('the jump leaves the ground on the very tick it is pressed', () => {
  const sim = standing();
  const y = sim.egg.y;
  sim.step({ x: 0, jump: true, pressed: true });
  assert.ok(sim.egg.y < y);
});

test('running starts fast and stops dead: no sliding', () => {
  const sim = standing(40);
  const ticks = until(sim, { x: 1, jump: false, pressed: false }, () => sim.egg.vx > 111);
  assert.ok(ticks * DT < 0.1, `full speed after ${ticks * DT}s`);
  const x = sim.egg.x;
  until(sim, idle, () => sim.egg.vx <= 0);
  assert.ok(sim.egg.x - x < 4, `slid ${sim.egg.x - x}px`);
});

test('a jump pressed just after leaving an edge still counts', () => {
  const sim = standing();
  const stump = sim.level.plats.find((p) => p.look === 'stump')!;
  sim.egg.x = stump.x + 12;
  sim.egg.y = stump.y - 4;
  sim.egg.ground = -1;
  until(sim, idle, () => sim.egg.ground === stump.id);
  const left: Controls = { x: -1, jump: false, pressed: false };
  until(sim, left, () => sim.egg.ground < 0);
  for (let i = 0; i < 6; i++) sim.step(left);
  sim.step({ x: -1, jump: true, pressed: true });
  assert.ok(sim.egg.vy < -100, 'jumped from thin air');
});

test('a jump pressed just before landing happens on landing', () => {
  const sim = standing();
  sim.step({ x: 0, jump: true, pressed: true });
  until(sim, idle, () => sim.egg.vy > 0 && sim.level.sections[0]!.floor - sim.egg.y < 12);
  sim.events.length = 0;
  sim.step({ x: 0, jump: true, pressed: true });
  for (let i = 0; i < 14; i++) sim.step({ x: 0, jump: true, pressed: false });
  assert.ok(sim.events.some((e) => e.kind === 'jump'), 'buffered jump fired');
});

test('the simulation is deterministic', () => {
  const play = (): string => {
    const sim = standing();
    for (let i = 0; i < 2400; i++) sim.step({ x: Math.sign(Math.sin(i / 37)), jump: i % 60 < 30, pressed: i % 60 === 0 });
    return JSON.stringify(sim.egg);
  };
  assert.equal(play(), play());
});
