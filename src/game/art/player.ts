import { Surface } from '../../engine/surface.ts';
import { art, quartered } from './art.ts';
import type { SpriteId } from './art.ts';
import { BEAT, idle } from './motion.ts';

/** Every drawing of the player: a small white bird that cannot fly. Each is a whole picture, feet on the bottom row. */
export type PlayerPose = Extract<SpriteId, `The bird/${string}`>;

const loop = <T>(all: readonly T[], t: number, each: number): T => all[Math.floor(Math.max(0, t) / each + 1e-6) % all.length]!;
const PAIR = [1, 2] as const;
const FOUR = [1, 2, 3, 4] as const;

export const idling = (t: number): PlayerPose => `The bird/Idle/${idle(t)}`;
/** `far` is how many pixels it has run, so that its feet keep up with it. */
export const running = (far: number): PlayerPose => `The bird/Running/Step ${loop(FOUR, far, 9)}`;
/** The same steps on the spot, for showing off in the nest. */
export const marching = (t: number): PlayerPose => `The bird/Running/Step ${loop(FOUR, t, BEAT / 2)}`;
export const falling = (t: number): PlayerPose => `The bird/Jumping/Falling ${loop(PAIR, t, BEAT / 2)}`;
export const stuck = (t: number): PlayerPose => `The bird/Diving/Stuck ${loop(PAIR, t, BEAT / 2)}`;

/** What it does in the nest at the end. */
export const DANCE = {
  idle: 'The bird/Idle/Idle 1',
  cheer: 'The bird/Dancing/Cheering',
  /** One wing up. */
  point: 'The bird/Jumping/Falling 1',
  /** Halfway through a twirl. */
  side: 'The bird/Jumping/Up',
  back: 'The bird/Idle/Idle 2',
  /** Knees bent, eyes shut. */
  duck: 'The bird/Landing/Crouched',
} as const satisfies Record<string, PlayerPose>;
export type DancePose = keyof typeof DANCE;

/** Room for any pose, with its feet at (PLAYER_X, PLAYER_Y). */
export const PLAYER_BOX = 48;
export const PLAYER_X = 24;
export const PLAYER_Y = 46;

/** How far the middle of a ball is above the feet. */
const ROLL = 9;

/** `quarters` is for the ball: how many quarter turns forwards it is. */
export function drawPlayer(into: Surface, pose: PlayerPose, face: number, quarters = 0): void {
  const a = art(pose);
  if (pose !== 'The bird/Tumbling/Ball') return into.blit(a, PLAYER_X - a.w / 2, PLAYER_Y - a.h, { flip: face < 0 });
  into.blit(quartered(a, quarters), PLAYER_X - a.w / 2, PLAYER_Y - ROLL - a.h / 2, { flip: face < 0 });
}
