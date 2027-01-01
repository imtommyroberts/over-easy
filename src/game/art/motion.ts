import { mod } from '../../engine/math.ts';

/** How long one drawing lasts, in seconds. Everybody moves to this, so that no bird seems more alive than another. */
export const BEAT = 0.5;

/** Which of its two drawings something is on: 0 or 1. `from` is a number of beats, to keep neighbours from moving together. */
export const beat = (t: number, from = 0): 0 | 1 => (mod(Math.floor(t / BEAT + from), 2) ? 1 : 0);

export type IdlePose = 'Idle 1' | 'Idle 2';

/** What a bird with nothing to do is doing. There are only ever two drawings to it. */
export const idle = (t: number, from = 0): IdlePose => (beat(t, from) ? 'Idle 2' : 'Idle 1');

/** Anything in a hurry goes four times as fast: running, flapping, talking. */
export const hurry = (t: number, from = 0): 1 | 2 => (beat(t * 4, from) ? 2 : 1);
