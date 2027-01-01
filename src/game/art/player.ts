import { Surface } from '../../engine/surface.ts';
import { art } from './art.ts';
import type { SpriteId } from './art.ts';
import { hurry, idle } from './motion.ts';

/** Every drawing of the player: a small white bird with a bad temper. Each is a whole picture, feet on the bottom row. */
export type PlayerPose = Extract<SpriteId, `The bird/${string}`>;

/** Most things it does take two drawings. */
export const idling = (t: number): PlayerPose => `The bird/Idle/${idle(t)}`;
/** `far` is how many pixels it has run, so that its feet keep up with it. */
export const running = (far: number): PlayerPose => `The bird/Running/Step ${Math.floor(far / 11) % 2 ? 2 : 1}`;
export const falling = (t: number): PlayerPose => `The bird/Jumping/Falling ${hurry(t)}`;
/** `turns` is how far round it is: 1 is all the way. */
export const tumbling = (turns: number): PlayerPose => `The bird/Tumbling/Turn ${([1, 2, 3, 4] as const)[((Math.round(turns * 4) % 4) + 4) % 4]!}`;
export const marching = (t: number): PlayerPose => `The bird/Marching/Step ${hurry(t)}`;
export const stuck = (t: number): PlayerPose => `The bird/Diving/Stuck ${hurry(t)}`;

/** What it does in the nest at the end. */
export const DANCE = {
  idle: 'The bird/Dancing/Waiting',
  cheer: 'The bird/Dancing/Cheering',
  /** One wing up, one down. */
  point: 'The bird/Dancing/Pointing',
  /** Facing right, halfway through a twirl. */
  side: 'The bird/Idle/Idle 1',
  back: 'The bird/Dancing/From behind',
  duck: 'The bird/Landing/Crouched',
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
