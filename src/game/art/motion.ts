import { mod } from '../../engine/math.ts';

/** How long one beat lasts, in seconds. Everybody moves to this, so that no bird seems more alive than another. */
export const BEAT = 0.25;

export type IdlePose = 'Idle 1' | 'Idle 2';

/** Breathing: up for two beats, down for two. `from` is a number of beats, to keep neighbours from moving together. */
export const idle = (t: number, from = 0): IdlePose => (mod(t / BEAT + from, 4) < 2 ? 'Idle 1' : 'Idle 2');

/** True and false by turns, twice as fast as a beat: beaks that are talking, small wings. */
export const flicker = (t: number): boolean => mod(t / BEAT, 1) < 0.5;

/** The woodpecker rests for eight beats and then knocks twice. True while its beak is on the wood. */
export const pecking = (t: number): boolean => [8.5, 9.5].some((n) => mod(t / BEAT - n, 11) < 0.5);
