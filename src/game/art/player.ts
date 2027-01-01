import { Surface } from '../../engine/surface.ts';
import { art } from './art.ts';
import type { SpriteId } from './art.ts';

/** Every drawing of the player: a small white bird with a bad temper. Each is a whole picture, feet on the bottom row. */
export type PlayerPose = Extract<SpriteId, `The bird/${string}`>;

/** How long one drawing lasts when nobody is in a hurry, in seconds. Anything quick takes half as long. */
export const BEAT = 0.25;

const loop = <T>(all: readonly T[], t: number, each: number): T => all[Math.floor(Math.max(0, t) / each + 1e-6) % all.length]!;
const PAIR = [1, 2] as const;
const FOUR = [1, 2, 3, 4] as const;

/** Breathing for two seconds, then a second of tapping its foot. */
export const idling = (t: number): PlayerPose => (Math.floor(t / BEAT) % 12 < 8 ? `The bird/Idle/Idle ${loop(PAIR, t, BEAT)}` : `The bird/Idle/Fidget ${loop(PAIR, t, BEAT)}`);
/** `far` is how many pixels it has run, so that its feet keep up with it. */
export const running = (far: number): PlayerPose => `The bird/Running/Step ${loop(FOUR, far, 9)}`;
export const falling = (t: number): PlayerPose => `The bird/Jumping/Falling ${loop(PAIR, t, BEAT / 2)}`;
/** `turns` is how far round it is: 1 is all the way. */
export const tumbling = (turns: number): PlayerPose => `The bird/Tumbling/Turn ${FOUR[((Math.round(turns * 4) % 4) + 4) % 4]!}`;
export const dazed = (t: number): PlayerPose => `The bird/Hurt/Dazed ${loop(PAIR, t, BEAT / 2)}`;
export const marching = (t: number): PlayerPose => `The bird/Marching/Step ${loop(FOUR, t, BEAT / 2)}`;
export const diving = (t: number): PlayerPose => `The bird/Diving/Diving ${loop(PAIR, t, BEAT / 2)}`;
export const stuck = (t: number): PlayerPose => `The bird/Diving/Stuck ${loop(PAIR, t, BEAT / 2)}`;

/** What it does in the nest at the end, seen from the front. */
export const DANCE = {
  idle: 'The bird/Dancing/Waiting',
  cheer: 'The bird/Dancing/Cheering',
  /** One wing up, one down. */
  point: 'The bird/Dancing/Pointing',
  /** Facing right, halfway through a twirl. */
  side: 'The bird/Dancing/Sideways',
  back: 'The bird/Dancing/From behind',
  /** Knees bent, eyes shut. */
  duck: 'The bird/Dancing/Ducking',
} as const satisfies Record<string, PlayerPose>;
export type DancePose = keyof typeof DANCE;

/** Room for any pose, with its feet at (PLAYER_X, PLAYER_Y). */
export const PLAYER_BOX = 48;
export const PLAYER_X = 24;
export const PLAYER_Y = 46;

export function drawPlayer(into: Surface, pose: PlayerPose, face: number): void {
  const a = art(pose);
  into.blit(a, PLAYER_X - a.w / 2, PLAYER_Y - a.h, { flip: face < 0 });
}
