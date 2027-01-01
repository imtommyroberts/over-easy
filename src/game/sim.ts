import { approach, clamp, mod, smoothstep, TAU } from '../engine/math.ts';
import type { Beat, Hazard, Level, Path, Plat, Wind } from './level/types.ts';
import { FIELD } from './level/types.ts';
import { BEND, BODY, CRUMBLE, DT, FALL, JUMP, KICK, KNOCK, RUN, SECTION_SECONDS, UPDRAFT, WIND } from './tuning.ts';

export interface Controls {
  /** -1, 0 or 1. */
  x: number;
  /** Held down now. */
  jump: boolean;
  /** Went down this tick. */
  pressed: boolean;
}

export type SimEvent =
  | { kind: 'jump' | 'step' | 'scramble'; x: number; y: number }
  | { kind: 'kick'; x: number; y: number; side: number }
  | { kind: 'land'; x: number; y: number; impact: number; fall: number; plat: number }
  | { kind: 'splat'; x: number; y: number; fall: number }
  | { kind: 'fell'; drop: number }
  | { kind: 'bounce'; x: number; y: number; plat: number }
  | { kind: 'shake' | 'crumble' | 'mend'; plat: number }
  | { kind: 'open' | 'shut'; plat: number }
  | { kind: 'ouch'; x: number; y: number; hazard: number }
  | { kind: 'goal'; section: number }
  | { kind: 'timeout' };

export interface Egg {
  /** Midpoint between the feet. */
  x: number;
  y: number;
  vx: number;
  vy: number;
  face: number;
  /** Id of the platform underfoot, or -1. */
  ground: number;
  coyote: number;
  buffer: number;
  /** Rising from a jump whose button is still down. */
  held: boolean;
  wallSide: number;
  wallTime: number;
  /** Pressed against a wall and sliding down it. */
  gripping: boolean;
  lock: number;
  kicks: number;
  kickSide: number;
  /** Highest point since leaving the ground, and the last height stood on. */
  peak: number;
  lastGround: number;
  /** Sideways speed borrowed from whatever we jumped off. */
  carry: number;
  stun: number;
  /** Seconds before anything can knock the egg again. */
  mercy: number;
  /** Being carried up by warm air. */
  aloft: boolean;
  stride: number;
}

const newEgg = (): Egg => ({
  x: 0, y: 0, vx: 0, vy: 0, face: 1, ground: -1, coyote: 0, buffer: 0, held: false,
  wallSide: 0, wallTime: 0, gripping: false, lock: 0, kicks: 0, kickSide: 0,
  peak: 0, lastGround: 0, carry: 0, stun: 0, mercy: 0, aloft: false, stride: 0,
});

const EPS = 0.01;
const BUCKET = 64;

export function pathAt(p: Plat, path: Path, t: number, out: { x: number; y: number }): void {
  if (path.kind === 'sway') {
    const a = TAU * (t / path.period + path.phase);
    out.x = p.x + Math.sin(a) * path.ax;
    out.y = p.y + Math.sin(a * (path.ax ? 2 : 1)) * path.ay;
  } else if (path.kind === 'loop') {
    const span = path.x1 - path.x0;
    out.x = path.x0 + mod(p.x - path.x0 + path.speed * t, span);
    const along = (out.x - path.x0) / span;
    out.y = p.y + Math.sin(TAU * (t / 2.6 + p.x / 97)) * path.bob - path.climb * (path.speed > 0 ? along : 1 - along);
  } else if (path.kind === 'fall') {
    const u = mod(t / path.period + path.phase, 1);
    out.x = p.x + Math.sin(TAU * u * 2) * path.ax;
    out.y = p.y + u * path.drop;
  } else if (path.kind === 'round') {
    const a = TAU * (t / path.period + path.phase);
    out.x = p.x + Math.sin(a) * path.r;
    out.y = p.y - Math.cos(a) * path.r;
  } else {
    const u = mod(t / path.period + path.phase, 1);
    const k = u < 0.12 ? 0 : u < 0.5 ? smoothstep((u - 0.12) / 0.38) : u < 0.62 ? 1 : 1 - smoothstep((u - 0.62) / 0.38);
    out.x = p.x;
    out.y = p.y - k * path.rise;
  }
}

/** How far through its cycle a beat is, 0 to 1. It is on while this is below `on`. */
export const beatAt = (b: Beat, t: number): number => mod(t / b.period + b.phase, 1);

/** Is this hazard live at time `t`, and how far has it dropped? -1 when it is harmless. */
export function threat(h: Hazard, t: number): number {
  if (!h.beat) return 0;
  const u = beatAt(h.beat, t) / h.beat.on;
  return u >= 1 ? -1 : h.drop * u * u;
}

/** Seconds since the last gust began. */
const gustAge = (w: Wind, t: number): number => mod(t / w.period + w.phase, 1) * w.period;

/** How hard it is blowing at time `t`, 0 to 1. Only the clock decides. */
export function gale(w: Wind, t: number): number {
  const age = gustAge(w, t);
  return smoothstep(age / WIND.swell) * (1 - smoothstep((age - WIND.blow * w.period + WIND.fade) / WIND.fade));
}

/** How near the next gust is: 0 while it blows and in the calm after, then rising to 1 as the next one starts. */
export const brewing = (w: Wind, t: number): number => clamp(1 - (w.period - gustAge(w, t)) / WIND.warn, 0, 1);

/** Wind speed felt at height `y` at time `t`. */
export function windAt(winds: readonly Wind[], y: number, t: number): number {
  for (const w of winds) {
    if (y < w.y0 || y > w.y1) continue;
    return w.force * gale(w, t) * smoothstep(Math.min(y - w.y0, w.y1 - y) / WIND.edge);
  }
  return 0;
}

/**
 * The whole rulebook, with no drawing, sound or clock of its own. It advances in fixed ticks and
 * depends only on its inputs, so the solver, the tests and the browser all play the same game.
 */
export class Sim {
  readonly level: Level;
  egg: Egg = newEgg();
  t = 0;
  section = 0;
  clock = SECTION_SECONDS;
  running = false;
  /** Set while a scene is playing: the egg obeys gravity but not the player. */
  limp = false;
  events: SimEvent[] = [];

  /** Live platform positions, and how far each moved this tick. */
  readonly px: Float64Array;
  readonly py: Float64Array;
  readonly dx: Float64Array;
  readonly dy: Float64Array;
  /** Crumbling platforms: seconds until the next change. 0 means whole and untouched. */
  readonly wear: Float64Array;
  readonly gone: Uint8Array;
  /** Ropes: how far they are being pulled down, and how fast. */
  readonly dip: Float64Array;
  readonly dipV: Float64Array;

  private buckets = new Map<number, Plat[]>();
  private moving: Plat[] = [];
  private springy: Plat[] = [];
  private brittle: Plat[] = [];
  private bendy: Plat[] = [];
  private timed: Plat[] = [];
  private spot = { x: 0, y: 0 };

  constructor(level: Level) {
    this.level = level;
    const n = level.plats.length;
    this.px = Float64Array.from(level.plats, (p) => p.x);
    this.py = Float64Array.from(level.plats, (p) => p.y);
    this.dx = new Float64Array(n);
    this.dy = new Float64Array(n);
    this.wear = new Float64Array(n);
    this.gone = new Uint8Array(n);
    this.dip = new Float64Array(n);
    this.dipV = new Float64Array(n);
    for (const p of level.plats) {
      let top = p.y;
      let bottom = p.y + p.h;
      if (p.path) {
        this.moving.push(p);
        const reach = p.path.kind === 'sway' ? p.path.ay : p.path.kind === 'loop' ? p.path.bob : p.path.kind === 'round' ? p.path.r : 0;
        top -= reach + (p.path.kind === 'lift' ? p.path.rise : p.path.kind === 'loop' ? p.path.climb : 0);
        bottom += reach + (p.path.kind === 'fall' ? p.path.drop : 0);
      }
      if (p.kind === 'rope') {
        this.springy.push(p);
        bottom += p.sag + 16;
      }
      if (p.kind === 'bend') {
        this.bendy.push(p);
        bottom += p.sag;
      }
      if (p.kind === 'timed') this.timed.push(p);
      if (p.kind === 'crumble') this.brittle.push(p);
      for (let b = Math.floor((top - 16) / BUCKET); b <= Math.floor((bottom + 24) / BUCKET); b++) {
        const list = this.buckets.get(b);
        if (list) list.push(p);
        else this.buckets.set(b, [p]);
      }
    }
    this.placePlatforms();
    this.respawn(0);
  }

  /** Stand the egg at the start of a section with a full, stopped clock. */
  respawn(section: number): void {
    const s = this.level.sections[section]!;
    this.section = section;
    this.clock = SECTION_SECONDS;
    this.running = false;
    this.limp = false;
    this.egg = newEgg();
    this.egg.x = s.spawnX;
    this.egg.y = s.floor;
    this.egg.peak = this.egg.lastGround = s.floor;
    this.land(this.floorOf(section), 0, true);
  }

  /** Bank a finished section and wind the clock for the next one, without moving the egg. */
  advance(): void {
    this.section++;
    this.clock = SECTION_SECONDS;
    this.running = false;
  }

  private floorOf(section: number): Plat {
    const y = this.level.sections[section]!.floor;
    return this.level.plats.find((p) => p.look === 'floor' && p.y === y)!;
  }

  /** Height of the walkable surface of `p` under `x`, including rope sag. */
  topAt(p: Plat, x: number): number {
    const y = this.py[p.id]!;
    if (p.kind !== 'rope' && p.kind !== 'bend') return y;
    const u = clamp((x - p.x) / p.w, 0, 1);
    if (p.kind === 'bend') return y + this.dip[p.id]! * (p.side === 'l' ? u : 1 - u) ** BEND.curve;
    return y + (p.sag + this.dip[p.id]!) * 4 * u * (1 - u);
  }

  private near(y: number): readonly Plat[] {
    return this.buckets.get(Math.floor(y / BUCKET)) ?? [];
  }

  private placePlatforms(): void {
    for (const p of this.moving) {
      pathAt(p, p.path!, this.t, this.spot);
      const ddx = this.spot.x - this.px[p.id]!;
      // A looping flyer that just wrapped has teleported, not moved.
      const wrapped = Math.abs(ddx) > 40 || Math.abs(this.spot.y - this.py[p.id]!) > 40;
      this.dx[p.id] = wrapped ? 0 : ddx;
      this.dy[p.id] = wrapped ? 0 : this.spot.y - this.py[p.id]!;
      this.px[p.id] = this.spot.x;
      this.py[p.id] = this.spot.y;
    }
    for (const p of this.timed) {
      const shut = beatAt(p.beat!, this.t) >= p.beat!.on ? 1 : 0;
      if (shut === this.gone[p.id]) continue;
      this.gone[p.id] = shut;
      this.events.push({ kind: shut ? 'shut' : 'open', plat: p.id });
    }
  }

  private wearPlatforms(): void {
    for (const p of this.brittle) {
      const id = p.id;
      if (this.wear[id]! <= 0) continue;
      this.wear[id]! -= DT;
      if (this.wear[id]! > 0) continue;
      if (this.gone[id]) {
        this.gone[id] = 0;
        this.wear[id] = 0;
        this.events.push({ kind: 'mend', plat: id });
      } else {
        this.gone[id] = 1;
        this.wear[id] = CRUMBLE.gone;
        this.events.push({ kind: 'crumble', plat: id });
      }
    }
    for (const p of this.springy) {
      const id = p.id;
      const load = this.egg.ground === id ? 5 : 0;
      if (!load && Math.abs(this.dip[id]!) + Math.abs(this.dipV[id]!) < 0.01) continue;
      this.dipV[id]! += ((load - this.dip[id]!) * 420 - this.dipV[id]! * 13) * DT;
      this.dip[id]! += this.dipV[id]! * DT;
    }
    for (const p of this.bendy) {
      const on = this.egg.ground === p.id;
      this.dip[p.id] = approach(this.dip[p.id]!, on ? p.sag : 0, (on ? BEND.give : BEND.back) * DT);
    }
  }

  step(c: Controls): void {
    const e = this.egg;
    const x = this.limp ? 0 : c.x;
    const holding = c.jump && !this.limp;
    this.t += DT;
    this.placePlatforms();
    this.wearPlatforms();

    // Ride whatever is underfoot, unless it has gone or we have walked off it.
    if (e.ground >= 0) {
      const g = this.level.plats[e.ground]!;
      const gx = this.px[g.id]!;
      // A feather that has reached the bottom is back at the top: do not go with it.
      const swept = g.path?.kind === 'fall' && this.py[g.id]! < e.y - 40;
      const there = !swept && !this.gone[g.id] && e.x + this.dx[g.id]! + BODY.half > gx && e.x + this.dx[g.id]! - BODY.half < gx + g.w;
      if (there) {
        this.moveX(this.dx[g.id]! + g.run * DT);
        e.y = this.topAt(g, e.x);
        e.carry = this.dx[g.id]! / DT + g.run;
      } else this.leaveGround(JUMP.coyote);
    }

    // Intent.
    e.stun = Math.max(0, e.stun - DT);
    e.mercy = Math.max(0, e.mercy - DT);
    e.lock = Math.max(0, e.lock - DT);
    const want = e.stun > 0 || e.lock > 0 ? 0 : x;
    if (want) e.face = want;
    e.buffer = c.pressed && !this.limp && e.stun <= 0 ? JUMP.buffer : Math.max(0, e.buffer - DT);
    e.coyote = Math.max(0, e.coyote - DT);
    e.wallTime = Math.max(0, e.wallTime - DT);

    // Run.
    if (e.lock <= 0) {
      const onGround = e.ground >= 0;
      const against = want !== 0 && want * e.vx < 0;
      const rate = want === 0 ? (onGround ? RUN.stop : RUN.airStop)
        : against ? (onGround ? RUN.turn : RUN.airTurn)
        : onGround ? RUN.accel : RUN.airAccel;
      e.vx = approach(e.vx, want * RUN.speed, rate * DT);
    }

    // Jump, or kick off a wall.
    if (e.buffer > 0) {
      if (e.ground >= 0 || e.coyote > 0) this.jump();
      else if (e.wallTime > 0) this.kick();
    }

    // Sideways.
    if (e.ground < 0) {
      e.carry = approach(e.carry, 0, 60 * DT);
      const gust = windAt(this.level.winds, e.y, this.t);
      this.moveX((e.vx + e.carry + gust) * DT);
      this.touchWalls(want);
    } else {
      this.moveX(e.vx * DT);
      e.gripping = false;
      const g = this.level.plats[e.ground]!;
      e.y = this.topAt(g, e.x);
      if (Math.abs(e.vx) > 20) {
        e.stride += Math.abs(e.vx) * DT;
        if (e.stride > 15) {
          e.stride -= 15;
          this.events.push({ kind: 'step', x: e.x, y: e.y });
        }
      } else e.stride = 0;
    }

    // Up and down.
    e.aloft = false;
    if (e.ground < 0) {
      e.held = e.held && holding && e.vy < 0;
      let g = JUMP.gravity;
      if (holding && Math.abs(e.vy) < JUMP.apexSpeed) g *= JUMP.apex;
      else if (e.vy >= 0) g *= JUMP.fall;
      else if (!e.held && !this.flung) g *= JUMP.release;
      const before = e.vy;
      e.vy = Math.min(e.vy + g * DT, JUMP.maxFall);
      for (const w of this.level.updrafts) {
        if (e.x < w.x0 || e.x > w.x1 || e.y < w.y0 || e.y > w.y1 || before < -UPDRAFT.speed) continue;
        e.vy = approach(before, -UPDRAFT.speed, UPDRAFT.pull * DT);
        e.aloft = true;
        e.gripping = false;
        // A long float is not a long fall.
        e.peak = e.y;
      }
      if (e.gripping && e.vy > KICK.gripSpeed) e.vy = approach(before, KICK.gripSpeed, KICK.grip * DT);
      this.moveY(((before + e.vy) / 2) * DT);
    }

    this.touchHazards();

    // The clock starts the first time the egg leaves the floor, and only then.
    if (this.running && !this.limp) {
      this.clock -= DT;
      if (this.clock <= 0) {
        this.clock = 0;
        this.running = false;
        this.limp = true;
        this.events.push({ kind: 'timeout' });
      }
    }
  }

  /** True while a bounce is throwing the egg upward: letting go of jump must not cut it short. */
  private flung = false;

  private touchHazards(): void {
    const e = this.egg;
    if (e.mercy > 0 || this.limp) return;
    for (const h of this.level.hazards) {
      if (h.y > e.y || h.y + h.h + h.drop < e.y - BODY.height) continue;
      const fallen = threat(h, this.t);
      if (fallen < 0) continue;
      const y = h.y + fallen;
      if (e.x + BODY.half - KNOCK.trim <= h.x || e.x - BODY.half + KNOCK.trim >= h.x + h.w) continue;
      if (e.y <= y + KNOCK.trim || e.y - BODY.height + KNOCK.trim >= y + h.h) continue;
      const dir = h.dir || (e.x < h.x + h.w / 2 ? -1 : 1);
      if (e.ground >= 0) this.leaveGround(0);
      e.vx = dir * KNOCK.out;
      e.vy = -KNOCK.up;
      e.face = -dir;
      e.lock = KNOCK.lock;
      e.mercy = KNOCK.mercy;
      e.held = e.gripping = this.flung = false;
      e.coyote = e.buffer = e.wallTime = e.carry = 0;
      this.events.push({ kind: 'ouch', x: e.x, y: e.y - 7, hazard: h.id });
      return;
    }
  }

  private jump(): void {
    const e = this.egg;
    this.events.push({ kind: 'jump', x: e.x, y: e.y });
    e.vy = -JUMP.speed;
    e.held = true;
    this.flung = false;
    if (e.ground >= 0) {
      const g = this.level.plats[e.ground]!;
      if (g.kind === 'rope') this.dipV[g.id]! += 60;
    }
    this.leaveGround(0);
    e.buffer = 0;
    if (!this.running && !this.limp && this.section < this.level.sections.length) this.running = true;
  }

  private kick(): void {
    const e = this.egg;
    const side = e.wallSide;
    const n = e.kickSide === side ? e.kicks + 1 : 0;
    const power = KICK.fade[n];
    if (power === undefined) return;
    e.kicks = n;
    e.kickSide = side;
    e.vx = -side * KICK.out;
    e.vy = -KICK.up * power;
    e.face = -side;
    e.lock = KICK.lock;
    e.held = true;
    this.flung = false;
    e.buffer = 0;
    e.wallTime = 0;
    e.gripping = false;
    e.carry = 0;
    e.peak = Math.min(e.peak, e.y);
    this.events.push({ kind: 'kick', x: e.x + side * BODY.half, y: e.y - 5, side });
  }

  private leaveGround(coyote: number): void {
    const e = this.egg;
    e.ground = -1;
    e.coyote = coyote;
    e.peak = e.y;
  }

  private moveX(d: number): void {
    const e = this.egg;
    e.x += d;
    const walled = this.section < 2;
    if (!walled) {
      // Open sky: cloud banks at either edge are soft stops, not walls to kick from.
      const nx = clamp(e.x, BODY.half, FIELD - BODY.half);
      if (nx !== e.x) {
        e.x = nx;
        e.vx = 0;
      }
    }
    for (const p of this.near(e.y - BODY.height / 2)) {
      if (!p.solid || this.gone[p.id]) continue;
      const x = this.px[p.id]!;
      const y = this.py[p.id]!;
      if (e.y <= y + EPS || e.y - BODY.height >= y + p.h - EPS) continue;
      if (e.x + BODY.half <= x || e.x - BODY.half >= x + p.w) continue;
      // Nearly over the lip: scramble up instead of bonking.
      const lip = e.y - y;
      if (e.ground < 0 && lip <= JUMP.scramble + 2 && e.vy > -60 && this.clearAbove(p, e.x, y)) {
        this.events.push({ kind: 'scramble', x: e.x, y });
        e.y = y;
        this.land(p, 0);
        continue;
      }
      const fromLeft = e.x < x + p.w / 2;
      e.x = fromLeft ? x - BODY.half : x + p.w + BODY.half;
      if (fromLeft === e.vx > 0) e.vx = 0;
      e.carry = 0;
    }
  }

  private clearAbove(p: Plat, x: number, y: number): boolean {
    for (const q of this.near(y - BODY.height / 2)) {
      if (!q.solid || q === p || this.gone[q.id]) continue;
      const qx = this.px[q.id]!;
      const qy = this.py[q.id]!;
      if (x + BODY.half > qx && x - BODY.half < qx + q.w && y > qy + EPS && y - BODY.height < qy + q.h - EPS) return false;
    }
    return true;
  }

  private touchWalls(want: number): void {
    const e = this.egg;
    let side = 0;
    for (const p of this.near(e.y - BODY.height / 2)) {
      if (!p.solid || this.gone[p.id]) continue;
      const x = this.px[p.id]!;
      const y = this.py[p.id]!;
      if (e.y - 3 <= y || e.y - BODY.height + 3 >= y + p.h) continue;
      if (Math.abs(e.x + BODY.half - x) <= KICK.reach) side = 1;
      else if (Math.abs(e.x - BODY.half - (x + p.w)) <= KICK.reach) side = -1;
    }
    if (side) {
      e.wallSide = side;
      e.wallTime = KICK.grace;
    }
    e.gripping = side !== 0 && want === side && e.vy > 0;
  }

  private moveY(d: number): void {
    const e = this.egg;
    const from = e.y;
    e.y += d;
    e.peak = Math.min(e.peak, e.y);
    if (e.vy < 0) {
      this.bumpHead();
      return;
    }
    // Find the highest surface the feet crossed on the way down, forgiving a near miss.
    let best: Plat | null = null;
    let bestY = Infinity;
    for (const p of this.near(e.y)) {
      if (this.gone[p.id]) continue;
      const x = this.px[p.id]!;
      if (e.x + BODY.half <= x || e.x - BODY.half >= x + p.w) continue;
      const top = this.topAt(p, e.x);
      const before = top - this.dy[p.id]!;
      const slack = p.solid ? 2 : JUMP.scramble;
      if (from > before + slack || e.y < top) continue;
      if (top < bestY) {
        best = p;
        bestY = top;
      }
    }
    if (best) {
      if (from > bestY + 1) this.events.push({ kind: 'scramble', x: e.x, y: bestY });
      e.y = bestY;
      this.land(best, e.vy);
    }
  }

  private bumpHead(): void {
    const e = this.egg;
    for (const p of this.near(e.y - BODY.height)) {
      if (!p.solid || this.gone[p.id]) continue;
      const x = this.px[p.id]!;
      const y = this.py[p.id]!;
      const head = e.y - BODY.height;
      if (head >= y + p.h || e.y <= y) continue;
      const intoLeft = e.x + BODY.half - x;
      const intoRight = x + p.w - (e.x - BODY.half);
      if (intoLeft <= 0 || intoRight <= 0) continue;
      if (intoLeft <= JUMP.corner) e.x = x - BODY.half;
      else if (intoRight <= JUMP.corner) e.x = x + p.w + BODY.half;
      else {
        e.y = y + p.h + BODY.height;
        e.vy = 0;
      }
    }
  }

  private land(p: Plat, impact: number, quiet = false): void {
    const e = this.egg;
    const fall = e.y - e.peak;
    e.kicks = 0;
    e.kickSide = 0;
    e.gripping = false;
    this.flung = false;

    if (p.kind === 'bounce' && !quiet) {
      e.vy = -p.power;
      e.held = false;
      this.flung = true;
      e.coyote = 0;
      e.peak = e.y;
      e.ground = -1;
      this.noteDrop();
      this.events.push({ kind: 'bounce', x: e.x, y: e.y, plat: p.id });
      return;
    }

    e.ground = p.id;
    e.vy = 0;
    e.held = false;
    e.coyote = 0;
    e.carry = 0;
    if (p.kind === 'rope') this.dipV[p.id]! += impact * 0.42;
    if (p.kind === 'crumble' && this.wear[p.id]! <= 0) {
      this.wear[p.id] = CRUMBLE.hold;
      this.events.push({ kind: 'shake', plat: p.id });
    }
    if (quiet) return;
    this.events.push({ kind: 'land', x: e.x, y: e.y, impact, fall, plat: p.id });
    if (fall > FALL.splat) {
      e.stun = FALL.stun;
      e.vx = 0;
      e.buffer = 0;
      this.events.push({ kind: 'splat', x: e.x, y: e.y, fall });
    }
    this.noteDrop();
    // Anything at or above the finish line counts, even if a bounce carried us past it.
    const s = this.level.sections[this.section];
    if (s && !this.limp && e.y <= s.top + 0.5) {
      this.running = false;
      this.events.push({ kind: 'goal', section: this.section });
    }
  }

  private noteDrop(): void {
    const e = this.egg;
    const drop = e.y - e.lastGround;
    if (drop > FALL.counts) this.events.push({ kind: 'fell', drop });
    e.lastGround = e.y;
  }

  /** Copy everything that changes, so a search can branch from here. */
  save(): SimSnapshot {
    return {
      egg: { ...this.egg }, t: this.t, section: this.section, clock: this.clock, running: this.running, limp: this.limp,
      flung: this.flung, wear: this.wear.slice(), gone: this.gone.slice(), dip: this.dip.slice(), dipV: this.dipV.slice(),
    };
  }

  load(s: SimSnapshot): void {
    this.egg = { ...s.egg };
    this.t = s.t;
    this.section = s.section;
    this.clock = s.clock;
    this.running = s.running;
    this.limp = s.limp;
    this.flung = s.flung;
    this.wear.set(s.wear);
    this.gone.set(s.gone);
    this.dip.set(s.dip);
    this.dipV.set(s.dipV);
    this.placePlatforms();
    this.events.length = 0;
  }
}

export interface SimSnapshot {
  egg: Egg;
  t: number;
  section: number;
  clock: number;
  running: boolean;
  limp: boolean;
  flung: boolean;
  wear: ArrayLike<number>;
  gone: ArrayLike<number>;
  dip: ArrayLike<number>;
  dipV: ArrayLike<number>;
}
