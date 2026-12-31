import { approach, clamp, easeOut, TAU, wobble } from '../engine/math.ts';
import type { Spring } from '../engine/math.ts';
import type { Surface } from '../engine/surface.ts';
import { drawEgg, EGG_X, EGG_Y, restPose } from './art/egg.ts';
import type { EggPose } from './art/egg.ts';
import type { Egg, SimEvent } from './sim.ts';

const FLIP = 0.42;

/**
 * Turns the simulation's dry facts into a character: stretch on take-off, squash on landing, a flip
 * off every wall, a tumble on the way down. None of this feeds back into the physics.
 */
export class EggActor {
  pose: EggPose = restPose();
  private squash: Spring = { pos: 0, vel: 0 };
  private lean = 0;
  private flipT = FLIP;
  private flipDir = 1;
  private tumble = 0;
  private blink = 2;
  private wince = 0;
  private idle = 0;
  /** Smooths the little snap when the egg scrambles over a lip. */
  private lift = 0;
  gaze: { x: number; y: number } | null = null;

  reset(): void {
    this.squash = { pos: 0, vel: 0 };
    this.flipT = FLIP;
    this.tumble = this.wince = this.lift = this.lean = 0;
  }

  poke(v: number): void {
    this.squash.vel += v;
  }

  flip(dir: number): void {
    this.flipT = 0;
    this.flipDir = dir || 1;
  }

  on(ev: SimEvent, e: Egg, before: { y: number }): void {
    switch (ev.kind) {
      case 'jump': this.squash.pos = Math.min(this.squash.pos, -0.1); this.squash.vel = 6.4; break;
      case 'kick': this.squash.vel = 5; this.flip(e.face); break;
      case 'bounce': this.squash.pos = -0.3; this.squash.vel = 10; this.flip(e.face); break;
      case 'land': {
        const k = clamp(ev.impact / 330, 0, 1);
        this.squash.vel = -(1.6 + k * 8.5);
        this.wince = k > 0.75 ? 0.12 : 0;
        break;
      }
      case 'ouch': this.squash.pos = -0.3; this.squash.vel = 6; this.wince = 0.4; this.flip(-e.face); break;
      case 'splat': this.squash.pos = -0.42; this.squash.vel = 0; break;
      case 'scramble': this.lift = clamp(before.y - ev.y, 0, 9); this.squash.vel += 2; break;
      default:
    }
  }

  update(e: Egg, dt: number, scripted = false): void {
    const p = this.pose;
    const air = e.ground < 0 && !scripted;
    const speed = Math.abs(e.vx);
    wobble(this.squash, air ? clamp(Math.abs(e.vy) / 330, 0, 1) * 0.12 : 0, 520, 21, dt);
    const q = clamp(this.squash.pos, -0.48, 0.4);
    p.sy = 1 + q;
    p.sx = 1 / (1 + q * 0.82);

    this.lean = approach(this.lean, clamp(e.vx / 112, -1.3, 1.3) * (air ? 1.3 : 1.9), 22 * dt);
    p.lean = this.lean;
    p.face = e.face;
    p.stride += speed * dt * 0.44;
    this.lift = approach(this.lift, 0, 95 * dt);

    // Spin: one clean flip off walls and bounces, or a helpless tumble on a long drop.
    this.flipT = Math.min(FLIP, this.flipT + dt);
    const falling = air ? e.y - e.peak : 0;
    if (falling > 120 && e.vy > 0) this.tumble += dt * 9 * e.face;
    else if (!air) this.tumble = 0;
    p.spin = this.flipT < FLIP ? easeOut(this.flipT / FLIP) * TAU * this.flipDir : this.tumble;

    if (e.stun > 0) p.legs = 'splat';
    else if (this.flipT < FLIP * 0.8 || this.tumble !== 0) p.legs = 'none';
    else if (e.gripping) p.legs = 'grip';
    else if (air) {
      p.legs = e.vy < 0 ? 'rise' : 'fall';
      if (e.vy > 0) p.stride += dt * 7;
    } else p.legs = speed > 14 ? 'run' : 'stand';

    this.blink -= dt;
    if (this.blink < -0.11) this.blink = 1.4 + Math.random() * 3.2;
    this.wince = Math.max(0, this.wince - dt);
    this.idle = air || speed > 5 ? 0 : this.idle + dt;
    p.eyes = e.stun > 0 ? 'dizzy' : this.tumble !== 0 || falling > 70 ? 'wide' : this.wince > 0 || this.blink < 0 ? 'shut' : 'open';
    const gx = this.gaze ? clamp((this.gaze.x - e.x) / 40, -1, 1) : 0;
    const gy = this.gaze ? clamp((e.y - 8 - this.gaze.y) / 40, -1, 1) : air ? clamp(-e.vy / 250, -1, 1) : this.idle > 2.5 ? 1 : 0;
    p.gazeX = approach(p.gazeX, gx, 6 * dt);
    p.gazeY = approach(p.gazeY, gy, 6 * dt);
  }

  /** Paint into the little actor surface; returns the offset of its corner from the feet. */
  draw(into: Surface): { x: number; y: number } {
    into.clear();
    into.at(0, 0).blit(drawEgg(this.pose), 0, 0);
    return { x: -(EGG_X + 1), y: -(EGG_Y + 1) + this.lift };
  }
}
