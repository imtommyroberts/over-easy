import { approach, clamp, easeOut } from '../engine/math.ts';
import type { Surface } from '../engine/surface.ts';
import { drawPlayer, falling, idling, PLAYER_X, PLAYER_Y, running } from './art/player.ts';
import type { PlayerPose } from './art/player.ts';
import type { Egg, SimEvent } from './sim.ts';

const FLIP = 0.42;
/** Seconds the little jump out of the ground takes. */
const HOP = 0.42;

const BALL: PlayerPose = 'The bird/Tumbling/Ball';

/** What a scene wants the bird to do, instead of whatever its legs would be doing. */
export interface Act {
  pose: PlayerPose;
  face: number;
  /** Pixels from where it stands. */
  x?: number;
  up?: number;
}

/**
 * Turns the simulation's dry facts into a character: a crouch on landing, a somersault off every wall, a
 * tumble on the way down. It only chooses drawings. None of this feeds back into the physics.
 */
export class Actor {
  pose: PlayerPose = 'The bird/Idle/Idle 1';
  face = 1;
  act: Act | null = null;
  /** Somebody to look at while standing still. */
  gaze: { x: number } | null = null;
  private crouch = 0;
  private flipT = FLIP;
  private flipDir = 1;
  private hopT = HOP;
  private tumble = 0;
  /** Quarter turns made, while it is a ball. */
  private quarters = 0;
  private idle = 0;
  private far = 0;
  private t = 0;
  /** Smooths the little snap when the bird scrambles over a lip. */
  private lift = 0;

  reset(): void {
    this.act = null;
    this.flipT = FLIP;
    this.hopT = HOP;
    this.tumble = this.lift = this.crouch = this.idle = 0;
  }

  /** A somersault, forwards or backwards. */
  flip(dir: 1 | -1): void {
    this.flipT = 0;
    this.flipDir = dir;
  }

  /** Out of the ground, head over heels. */
  popOut(): void {
    this.hopT = 0;
    this.flip(-1);
  }

  on(ev: SimEvent, before: { y: number }): void {
    switch (ev.kind) {
      case 'jump': this.crouch = 0; break;
      case 'kick': case 'bounce': this.flip(1); break;
      case 'land': this.crouch = 0.05 + clamp(ev.impact / 330, 0, 1) * 0.1; break;
      case 'ouch': this.flip(-1); break;
      case 'scramble': this.lift = clamp(before.y - ev.y, 0, 9); break;
      default:
    }
  }

  update(e: Egg, dt: number, scripted = false): void {
    const air = e.ground < 0 && !scripted;
    const speed = Math.abs(e.vx);
    this.t += dt;
    this.far += speed * dt;
    this.crouch = Math.max(0, this.crouch - dt);
    this.lift = approach(this.lift, 0, 95 * dt);
    this.flipT = Math.min(FLIP, this.flipT + dt);
    this.hopT = Math.min(HOP, this.hopT + dt);
    // A helpless tumble on a long drop.
    const fallen = air ? e.y - e.peak : 0;
    if (fallen > 120 && e.vy > 0) this.tumble += dt * 1.45;
    else if (!air) this.tumble = 0;
    const still = !air && speed <= 14;
    this.idle = still ? this.idle + dt : 0;

    this.face = this.gaze && still ? (this.gaze.x < e.x ? -1 : 1) : e.face;
    this.quarters = Math.round(4 * (this.flipT < FLIP ? easeOut(this.flipT / FLIP) * this.flipDir : this.tumble));
    this.pose = this.flipT < FLIP ? BALL
      : e.stun > 0 ? 'The bird/Hurt/Dazed'
      : this.tumble > 0 ? BALL
      : e.gripping ? 'The bird/Holding on/Gripping'
      : air ? (e.vy < 0 ? 'The bird/Jumping/Up' : falling(this.t))
      // Nobody in a run stops to crouch.
      : this.crouch > (still ? 0 : 0.09) ? 'The bird/Landing/Crouched'
      : still ? idling(this.idle) : running(this.far);
  }

  /** Paint into the little actor surface; returns the offset of its corner from the feet. */
  draw(into: Surface): { x: number; y: number } {
    into.clear();
    const { act } = this;
    drawPlayer(into, act?.pose ?? this.pose, act?.face ?? this.face, this.quarters);
    const u = this.hopT / HOP;
    return { x: (act?.x ?? 0) - PLAYER_X, y: this.lift - (act?.up ?? 0) - 4 * u * (1 - u) * 18 - PLAYER_Y };
  }
}
