import { mod } from '../../engine/math.ts';

/** How long one drawing lasts, in seconds. Everybody moves to this, so that no bird seems more alive than another. */
export const BEAT = 0.25;

/** Beats spent standing about, and then on whatever this bird does to amuse itself. */
const REST = 8;
const FIDGET = 4;

export type IdlePose = 'Idle 1' | 'Idle 2' | 'Fidget 1' | 'Fidget 2';

/** What a bird with nothing to do is doing. `from` is a number of beats, to keep neighbours from moving together. */
export function idle(t: number, from = 0): IdlePose {
  const n = Math.floor(mod(t / BEAT + from, REST + FIDGET));
  return `${n < REST ? 'Idle' : 'Fidget'} ${n % 2 ? 2 : 1}`;
}

/** Only the standing about, for birds that must not distract. */
export const breathe = (t: number, from = 0): 'Idle 1' | 'Idle 2' => (Math.floor(mod(t / BEAT + from, 2)) ? 'Idle 2' : 'Idle 1');

/** True and false by turns, twice as fast: beaks that are talking, small wings. */
export const flicker = (t: number): boolean => mod(t / BEAT, 1) < 0.5;
