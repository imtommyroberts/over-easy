/**
 * A clumsy robot player. It aims at platforms the way a person does: late, slightly off, and
 * sometimes letting go of the button too soon. Used to measure how hard the levels really are.
 */
import { clamp, Rng } from '../src/engine/math.ts';
import type { Hazard, Plat, Updraft } from '../src/game/level/types.ts';
import { beatAt, pathAt, Sim, threat, windAt } from '../src/game/sim.ts';
import type { Controls, SimEvent, SimSnapshot } from '../src/game/sim.ts';
import { BODY, DT, RUN } from '../src/game/tuning.ts';

export interface Skill {
  name: string;
  /** Ticks between seeing and doing. */
  lag: number;
  takeoff: number;
  aim: number;
  /** Seconds spent looking before each hop. */
  think: number;
  /** Chance of fluffing the button on any one jump. */
  fluff: number;
  /** Chance per kick of being late. */
  kickLate: number;
  /** Seconds it takes to climb one pixel, falls and all. Says what falling out of the bottom of a climb costs. */
  pace: number;
}

export const SKILLS: Record<string, Skill> = {
  novice: { name: 'novice', lag: 15, takeoff: 5, aim: 5.5, think: 0.5, fluff: 0.09, kickLate: 0.2, pace: 0.14 },
  decent: { name: 'decent', lag: 10, takeoff: 3.2, aim: 3.6, think: 0.24, fluff: 0.04, kickLate: 0.1, pace: 0.04 },
  expert: { name: 'expert', lag: 5, takeoff: 1.5, aim: 2, think: 0.05, fluff: 0.01, kickLate: 0.03, pace: 0.025 },
};

export interface Shaft {
  left: number;
  right: number;
  /** y of the top and bottom of the stretch where both walls exist. */
  top: number;
  bottom: number;
}

/** Less ground than this beside some thorns is not worth landing on. */
const ROOM = 9;

export interface Hop {
  to: number;
  /** For a bounce: where to steer once thrown. */
  then: number;
  shaft: Shaft | null;
  /** Warm air to ride on the way. */
  lift?: Updraft;
}

export interface Outcome {
  /** Platform stood on at the end, or -1 if it never came down. */
  on: number;
  time: number;
  /** Waited the whole time for a chance to jump and never saw one. */
  gaveUp: boolean;
}

/** Nothing in the game keeps an egg in the air this long, even sliding down a wall from the top. */
const FLIGHT = 40;

const gauss = (r: Rng): number => Math.sqrt(-2 * Math.log(1 - r.next())) * Math.cos(6.2831853 * r.next());

export class Bot {
  readonly sim: Sim;
  readonly rng: Rng;
  readonly skill: Skill;
  /** Runs one tick and says what happened. Swap it out to play through the whole game instead of the bare simulation. */
  drive: (c: Controls) => SimEvent[];
  private heard: SimEvent[] = [];
  private seen: { x: number; vx: number }[] = [];
  private was = false;
  private spot = { x: 0, y: 0 };

  constructor(sim: Sim, skill: Skill, seed: number) {
    this.sim = sim;
    this.skill = skill;
    this.rng = new Rng(seed);
    this.drive = (c) => {
      sim.step(c);
      return sim.events.splice(0);
    };
  }

  private tick(x: number, jump: boolean): void {
    const s = this.sim;
    this.seen.push({ x: s.egg.x, vx: s.egg.vx });
    if (this.seen.length > 40) this.seen.shift();
    this.heard = this.drive({ x, jump, pressed: jump && !this.was });
    this.was = jump;
  }

  /** Where the platform will be `ahead` seconds from now. */
  private future(p: Plat, ahead: number): number {
    if (!p.path) return p.x;
    pathAt(p, p.path, this.sim.t + ahead, this.spot);
    return this.spot.x;
  }

  private steer(aim: number, slop = 1.5): number {
    const e = this.sim.egg;
    // Own movement is predicted, but the view of it is `lag` ticks old.
    const old = this.seen[Math.max(0, this.seen.length - 1 - this.skill.lag)] ?? e;
    const x = old.x + (e.vx * 0.6 + old.vx * 0.4) * this.skill.lag * DT;
    const gust = windAt(this.sim.level.winds, e.y, this.sim.t);
    const v = e.vx + e.carry + gust;
    const brake = (e.vx * Math.abs(e.vx)) / (2 * RUN.airStop) + (e.carry + gust) * 0.12;
    const err = aim - (x + brake);
    if (Math.abs(err) < slop) return 0;
    if (err > 0 && v > 0 && err < 1) return 0;
    return Math.sign(err);
  }

  private aimPoint(p: Plat, err: number, ahead: number): number {
    const x = this.future(p, ahead);
    let [lo, hi] = [x, x + p.w];
    // Thorns and cuckoos sit at one end or the other: treat the ledge as that much shorter.
    for (const h of this.on(p)) {
      if (h.look !== 'bramble' && h.look !== 'cuckoo') continue;
      if (h.x + h.w / 2 < (lo + hi) / 2) {
        // With no room on the near side of it, it has to be cleared.
        if (this.sim.egg.x < h.x && h.x - lo > ROOM) hi = Math.min(hi, h.x);
        else lo = Math.max(lo, h.x + h.w);
      } else if (this.sim.egg.x > h.x + h.w && hi - h.x - h.w > ROOM) lo = Math.max(lo, h.x + h.w);
      else hi = Math.min(hi, h.x);
    }
    const inset = Math.min(9, (hi - lo) / 2);
    return clamp(this.sim.egg.x, lo + inset, hi - inset) + err;
  }

  /** The ends of what can be walked on, from where the egg stands. Thorns right at the edge are jumped over, not walked through. */
  private ends(p: Plat): [number, number] {
    const x = this.sim.px[p.id]!;
    let [lo, hi] = [x, x + p.w];
    for (const h of this.on(p)) {
      if (h.look !== 'bramble') continue;
      if (h.x > this.sim.egg.x && hi - h.x - h.w < ROOM) hi = Math.min(hi, h.x - 7);
      else if (h.x + h.w < this.sim.egg.x && h.x - lo < ROOM) lo = Math.max(lo, h.x + h.w + 7);
    }
    return [lo, hi];
  }

  /** Hazards that reach the top of a platform. */
  private on(p: Plat): Hazard[] {
    if (p.path) return [];
    return this.sim.level.hazards.filter((h) => h.x < p.x + p.w && h.x + h.w > p.x && h.y + h.h + h.drop > p.y - 14 && h.y < p.y);
  }

  /** Will it be open, and will nothing be going off, when we come down on it? */
  private clear(p: Plat): boolean {
    const { t } = this.sim;
    if (p.beat && (beatAt(p.beat, t) > p.beat.on - 0.95 / p.beat.period || beatAt(p.beat, t + 0.3) > p.beat.on)) return false;
    for (const h of this.on(p)) {
      if (!h.beat || h.look === 'cuckoo') continue;
      for (let ahead = 0; ahead < 1.1; ahead += 0.1) if (threat(h, t + ahead) >= 0 && threat(h, t + ahead) >= h.drop - 40) return false;
    }
    return true;
  }

  /** Try one hop from the platform underfoot. Returns where the egg ended up standing. */
  hop(h: Hop, limit = 7): Outcome {
    const s = this.sim;
    const { plats } = s.level;
    const { skill, rng } = this;
    const t0 = s.t;
    const from = s.egg.ground;
    const a = plats[from]!;
    let b = plats[h.to]!;
    // Any leaf in the line will do.
    const line = plats.filter((p) => laneOf(plats, p.id) === laneOf(plats, h.to));
    this.was = false;

    let wait = a.kind === 'crumble' ? 0.02 : skill.think * rng.range(0.5, 1.5);
    while (wait > 0 && s.egg.ground >= 0) {
      this.tick(0, false);
      wait -= DT;
    }

    // Get to the take-off point.
    const slip = gauss(rng) * skill.takeoff;
    const aimErr = gauss(rng) * skill.aim;
    const hold = rng.chance(skill.fluff) ? rng.range(0.06, 0.2) : 9;
    const lead = 0.5;
    const moving = !!(a.path || b.path);
    const early = clamp(slip, -3, 6);
    // Crumbled, or about to: nobody jumps at a gap, they wait for it to grow back.
    const absent = (): boolean => b.kind === 'crumble' && (s.gone[b.id]! > 0 || s.wear[b.id]! > 0);
    const ready = (): boolean => {
      if (absent()) return false;
      const e = s.egg;
      if (!this.clear(b)) return false;
      if (h.lift) return e.x > h.lift.x1 ? e.x - h.lift.x1 < 16 + early || e.x <= a.x + 3 + early : e.x < h.lift.x0 ? h.lift.x0 - e.x < 16 + early || e.x >= a.x + a.w - 3 - early : true;
      if (h.shaft) return Math.abs(e.x - (h.shaft.left + h.shaft.right) / 2) < 8;
      const bx = this.future(b, lead);
      if (moving) {
        // Wait for the gap to be a comfortable one.
        if (b.path) pathAt(b, b.path, s.t + lead, this.spot);
        const rise = e.y - (b.path ? this.spot.y : b.y);
        const gap = Math.max(bx - (e.x + 4), e.x - 4 - (bx + b.w), 0);
        if (b.path?.kind === 'loop' && (bx < 4 || bx + b.w > 316)) return false;
        return rise <= 41 && rise >= -60 && gap <= (rise > 30 ? 38 : 46) + early;
      }
      const [lo, hi] = this.ends(a);
      if (bx + b.w / 2 > e.x + 4 && bx > e.x) return e.x >= Math.min(hi - 1, bx - 4) - early;
      if (bx + b.w < e.x) return e.x <= Math.max(lo + 1, bx + b.w + 4) + early;
      return true;
    };
    const walkTo = (): number => {
      const e = s.egg;
      const ax = s.px[from]!;
      const [lo, hi] = this.ends(a);
      const bx = this.future(b, lead);
      let goal = e.x;
      if (h.shaft) goal = (h.shaft.left + h.shaft.right) / 2;
      else if (h.lift) goal = clamp((h.lift.x0 + h.lift.x1) / 2, ax, ax + a.w);
      else if (bx > e.x) goal = Math.min(hi + 3, bx + 4);
      else if (bx + b.w < e.x) goal = Math.max(lo - 3, bx + b.w - 4);
      // Waiting for something is done from well inside the edge, with room for a run-up if it will keep still.
      const back = moving ? 3 : clamp(a.w / 3, 3, 15);
      const wait = moving || absent() || !this.clear(b);
      // A bending branch only holds still at the root.
      if (wait && a.kind === 'bend') goal = a.side === 'l' ? ax + 5 : ax + a.w - 5;
      else if (wait) goal = clamp(goal, ax + back, ax + a.w - back);
      return Math.abs(goal - e.x) < 1.5 ? 0 : Math.sign(goal - e.x);
    };
    const next = (): boolean => {
      let near = 1e9;
      let close = b;
      for (const p of line) {
        b = p;
        if (ready()) return true;
        const d = Math.abs(this.future(p, 0.9) + p.w / 2 - s.egg.x);
        if (d < near) {
          near = d;
          close = p;
        }
      }
      b = close;
      return false;
    };
    // Pressed against something solid, or a hair short of the edge it meant to reach, waiting changes
    // nothing: jump. The target may be on top of the obstacle, or beyond it.
    let halted = 0;
    while (!next() && halted <= skill.lag) {
      if (s.egg.ground < 0 && s.egg.coyote <= 0) break;
      if (s.t - t0 > limit && s.egg.ground >= 0) return { on: from, time: s.t - t0, gaveUp: true };
      const way = walkTo();
      const [lo, hi] = this.ends(a);
      const thorn = way !== 0 && s.egg.ground >= 0 && this.on(a).find((q) => q.look === 'bramble' && q.x + q.w > lo && q.x < hi && (way > 0 ? q.x - s.egg.x : s.egg.x - q.x - q.w) > 0 && (way > 0 ? q.x - s.egg.x : s.egg.x - q.x - q.w) < 9 + early);
      if (thorn) {
        // A little hop over the prickly bit.
        for (let i = 0; i < 90 && (i < 4 || s.egg.ground < 0); i++) this.tick(this.steer(way > 0 ? thorn.x + thorn.w + 9 : thorn.x - 9), i < 16);
        if (s.egg.ground < 0) break;
        if (s.egg.ground !== from) return { on: s.egg.ground, time: s.t - t0, gaveUp: false };
        continue;
      }
      this.tick(way, false);
      halted = s.egg.vx === 0 && s.egg.stun <= 0 && (way !== 0 || !moving) && !absent() && this.clear(b) ? halted + 1 : 0;
      if (s.egg.ground >= 0 && s.egg.ground !== from) return { on: s.egg.ground, time: s.t - t0, gaveUp: false };
    }

    // In the air.
    let target = b;
    let held = 0;
    let bounced = false;
    let bounces = 0;
    let release = 0;
    let kickWait = 0;
    let wallDir = 0;
    const jumpDir = h.lift ? Math.sign((h.lift.x0 + h.lift.x1) / 2 - s.egg.x) : Math.sign(this.aimPoint(b, 0, lead) - s.egg.x);
    this.tick(h.shaft ? 0 : h.lift ? jumpDir : Math.abs(this.aimPoint(b, 0, lead) - s.egg.x) > 3 ? jumpDir : 0, true);
    // See it through to the ground: stopping in mid-air would hide where a miss ends up.
    const t1 = s.t;
    let afloat = 0;
    while (s.t - t1 < FLIGHT) {
      const e = s.egg;
      if (e.ground >= 0 && e.stun <= 0) break;
      held += DT;
      for (const ev of this.heard) if (ev.kind === 'bounce') {
        bounces++;
        if (h.then < 0) continue;
        target = plats[h.then]!;
        bounced = true;
      }
      let jump = held < hold;
      let x: number;
      // Kicking to and fro without getting any higher: let go, and start again from the bottom.
      if (h.shaft && s.t - t1 > limit * 1.5) {
        x = 0;
        jump = false;
      } else if (h.shaft && e.y > target.y - 6 && e.y - BODY.height < h.shaft.bottom && e.y > h.shaft.top - 2) {
        // Climb: hold toward the next wall, press as we touch it.
        if (wallDir === 0) wallDir = e.x < (h.shaft.left + h.shaft.right) / 2 ? 1 : -1;
        x = wallDir;
        jump = release <= 0;
        release -= DT;
        if (e.wallTime > 0 && e.wallSide === wallDir && e.lock <= 0) {
          if (kickWait <= 0) kickWait = rng.chance(skill.kickLate) ? rng.range(0.1, 0.3) : rng.range(0.005, 0.05);
          kickWait -= DT;
          jump = kickWait > 0 && this.was && kickWait > DT * 3 ? false : kickWait <= 0;
          if (kickWait <= 0) {
            if (this.was) jump = false;
            else {
              jump = true;
              wallDir = -wallDir;
            }
          }
        }
      } else if (h.lift && e.y > target.y - 3 && e.y < h.lift.y1 + 8) {
        x = this.steer((h.lift.x0 + h.lift.x1) / 2 + aimErr, 3);
      } else {
        const ahead = clamp((target.y - e.y) / 200, 0.05, 0.45);
        x = this.steer(this.aimPoint(target, aimErr, target.path ? ahead : 0));
        if (bounced) jump = true;
        // Thrown by something it did not mean to land on: just get off it.
        if (bounces > 2) x = e.x < 160 ? 1 : -1;
      }
      // Bobbing on warm air it did not mean to catch, or for too long: get off it, and mean it.
      if (e.aloft) afloat += DT;
      if (afloat > (h.lift ? limit : 1)) x = 1;
      this.tick(x, jump);
    }
    return { on: s.egg.ground, time: s.t - t0, gaveUp: false };
  }

  /** Carry on from a saved moment. */
  resume(s: SimSnapshot): void {
    this.sim.load(s);
    this.seen.length = 0;
  }

  /** Stand the egg on platform `id` at a random spot and a random moment. */
  place(id: number): void {
    const s = this.sim;
    const p = s.level.plats[id]!;
    s.wear.fill(0);
    s.gone.fill(0);
    s.dip.fill(0);
    s.dipV.fill(0);
    s.t = this.rng.range(0, 40);
    s.section = p.look === 'floor' && p.goal >= 0 ? p.goal + 1 : p.section;
    s.clock = 0;
    s.running = true;
    s.limp = false;
    s.step({ x: 0, jump: false, pressed: false });
    // Find a moment when it is there to stand on.
    for (let i = 0; i < 1200 && s.gone[id]; i++) s.step({ x: 0, jump: false, pressed: false });
    // Feathers are caught from below, so never high up: anywhere else would flatter the next hop.
    if (p.path?.kind === 'fall') {
      const { period, phase } = p.path;
      s.t += ((this.rng.range(0.5, 0.85) - phase - s.t / period) % 1 + 1) * period;
      s.step({ x: 0, jump: false, pressed: false });
    }
    const e = s.egg;
    const x = s.px[id]!;
    const thorns = this.on(p).filter((h) => h.look === 'bramble');
    // Not in the brambles: nobody can stand there.
    for (let i = 0; i < 20; i++) {
      e.x = p.look === 'floor' ? this.rng.range(Math.max(30, x + 3), Math.min(290, x + p.w - 3)) : this.rng.range(x + 3, x + p.w - 3);
      if (!thorns.some((h) => e.x > h.x - BODY.half && e.x < h.x + h.w + BODY.half)) break;
    }
    e.x = clamp(e.x, 6, 314);
    e.vx = e.mercy = e.carry = e.stun = e.lock = e.buffer = e.coyote = 0;
    e.ground = -1;
    e.y = s.topAt(p, e.x) - 0.5;
    e.vy = 5;
    e.peak = e.lastGround = e.y;
    for (let i = 0; i < 6 && s.egg.ground < 0; i++) s.step({ x: 0, jump: false, pressed: false });
    s.events.length = 0;
    this.seen.length = 0;
  }
}

/** Things that go round in a line are interchangeable: the id of the first of the line `id` is in. */
export function laneOf(plats: readonly Plat[], id: number): number {
  const p = plats[id];
  if (p?.path?.kind === 'fall') return plats.find((q) => q.path?.kind === 'fall' && q.x === p.x && q.y === p.y)!.id;
  if (p?.path?.kind !== 'loop') return id;
  const { speed } = p.path;
  return plats.find((q) => q.path?.kind === 'loop' && q.y === p.y && q.path.speed === speed)!.id;
}

/** Facing pairs of walls close enough to climb between. */
export function findShafts(sim: Sim): Shaft[] {
  const walls = sim.level.plats.filter((p) => p.solid && p.h > 60);
  const out: Shaft[] = [];
  for (const l of walls) for (const r of walls) {
    const left = l.x + l.w;
    const gap = r.x - left;
    if (gap < 24 || gap > 72) continue;
    const top = Math.max(l.y, r.y);
    const bottom = Math.min(l.y + l.h, r.y + r.h);
    if (bottom - top < 60) continue;
    if (walls.some((w) => w !== l && w !== r && w.x < r.x && w.x + w.w > left && w.y < bottom && w.y + w.h > top)) continue;
    out.push({ left, right: r.x, top, bottom });
  }
  return out;
}

/** Hops worth trying from platform `a`. */
export function hopsFrom(a: Plat, all: readonly Plat[], shafts: readonly Shaft[], updrafts: readonly Updraft[] = []): Hop[] {
  const out: Hop[] = [];
  const spanGap = (p: Plat, q: Plat): number => {
    const [p0, p1] = extent(p);
    const [q0, q1] = extent(q);
    return Math.max(q0 - p1, p0 - q1, 0);
  };
  for (const b of all) {
    if (b === a || (b.goal >= 0 && b.section > a.section + 1)) continue;
    const [aHi, aLo] = heights(a);
    const [bHi, bLo] = heights(b);
    // The gentlest climb between them, wherever they are in their travels.
    const rise = Math.max(aHi - bLo, Math.min(0, aLo - bHi));
    const drop = bHi - aLo;
    const gap = spanGap(a, b);
    if (b.kind === 'bounce') {
      if (rise > 50 || drop > 140 || gap > 78) continue;
      const lift = (b.power * b.power) / 1592;
      for (const c of all) {
        if (c === b || c.kind === 'bounce') continue;
        const r2 = b.y - c.y;
        if (r2 > lift - 2 || r2 < 20 || spanGap(b, c) > 80) continue;
        out.push({ to: b.id, then: c.id, shaft: null });
      }
      continue;
    }
    if (rise <= 50 && drop <= 70 && gap <= 78) out.push({ to: b.id, then: -1, shaft: null });
    for (const u of updrafts) {
      const near = (p: Plat): boolean => p.x + p.w > u.x0 - 50 && p.x < u.x1 + 50;
      if (rise > 20 && near(a) && near(b) && a.y - 30 < u.y1 && a.y > u.y0 && b.y > u.y0 - 4 && b.y < u.y1) out.push({ to: b.id, then: -1, shaft: null, lift: u });
    }
    for (const s of shafts) {
      const [a0, a1] = extent(a);
      if (rise > 50 && a.y >= s.top && a.y - 16 <= s.bottom + 30 && a1 > s.left && a0 < s.right && b.y >= s.top - 40 && b.y <= s.top + 12 && spanGap({ ...a, x: s.left, w: s.right - s.left, path: null }, b) < 40)
        out.push({ to: b.id, then: -1, shaft: s });
    }
  }
  return out;
}

/** Highest and lowest y this platform ever reaches. */
function heights(p: Plat): [number, number] {
  if (p.path?.kind === 'lift') return [p.y - p.path.rise, p.y];
  if (p.path?.kind === 'fall') return [p.y, p.y + p.path.drop];
  if (p.path?.kind === 'loop') return [p.y - p.path.climb * 0.8, p.y - p.path.climb * 0.2];
  return [p.y, p.y];
}

function extent(p: Plat): [number, number] {
  if (p.look === 'floor') return [Math.max(0, p.x), Math.min(320, p.x + p.w)];
  if (p.path?.kind === 'sway') return [p.x - Math.abs(p.path.ax), p.x + p.w + Math.abs(p.path.ax)];
  if (p.path?.kind === 'loop') return [10, 310];
  return [p.x, p.x + p.w];
}
