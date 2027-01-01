import { mod, TAU } from '../../engine/math.ts';
import { Surface } from '../../engine/surface.ts';
import { art, stand } from './art.ts';
import { BEAT } from './motion.ts';
import type { IdlePose } from './motion.ts';

/** Hats for the townsfolk, placed on a sparrow's head. */
export const HATS = {
  bowler: 'Birds/Hats/Bowler',
  bonnet: 'Birds/Hats/Bonnet',
  chef: 'Birds/Hats/Chef',
  cap: 'Birds/Hats/Cap',
} as const;
export type Hat = keyof typeof HATS;

/** Where the top of a sparrow's head is: to the right of its middle, and above its feet. */
const CROWN: Record<IdlePose, readonly [number, number]> = { 'Idle 1': [1.5, 8], 'Idle 2': [1.5, 7], 'Fidget 1': [3.5, 5], 'Fidget 2': [3.5, 6] };

/** One of the townsfolk, standing at (x, y). */
export function drawSparrow(s: Surface, x: number, y: number, face = 1, hat: Hat | null = null, pose: IdlePose = 'Idle 1'): void {
  stand(s, `Birds/Sparrow/${pose}`, x, y, { flip: face < 0 });
  const [dx, dy] = CROWN[pose];
  if (hat) stand(s, HATS[hat], x + dx * (face < 0 ? -1 : 1), y - dy, { flip: face < 0 });
}

// ---------------------------------------------------------------- big flyers

export const STORK_X = 20;
export const STORK_Y = 26;
export const STORK_W = 56;
export const STORK_H = 52;

/** The stork, flying right: the same bird, and the same size, as when it stands. Its wings go round once as `flap` does. */
export function drawStork(flap: number, holding = false): Surface {
  const s = new Surface(STORK_W, STORK_H).at(STORK_X, STORK_Y);
  stand(s, `Birds/Stork/Flying ${mod(flap, TAU) < Math.PI ? 1 : 2}`, 3, 8);
  if (holding) stand(s, 'Birds/Stork/Sling', 17, 24);
  return s;
}

/** The middle of the goose's back, which is where you stand. */
export const GOOSE_X = 16;
export const GOOSE_Y = 16;

/** A goose, flying right. */
export const drawGoose = (t: number): Surface => art(`Birds/Goose/Flying ${mod(t, BEAT * 2) < BEAT ? 1 : 2}`);

/** The chick who was in there all along. */
export const CHICK = {
  idle: art('Birds/Chick/Idle'),
  cheer: art('Birds/Chick/Cheering'),
  /** One wing up, one down. */
  point: art('Birds/Chick/Pointing'),
  /** Facing right, halfway through a twirl. */
  side: art('Birds/Chick/Sideways'),
  back: art('Birds/Chick/From behind'),
  /** Knees bent, eyes shut. */
  duck: art('Birds/Chick/Ducking'),
};
export type ChickPose = keyof typeof CHICK;
