import { Rng } from '../../engine/math.ts';
import type { Hazard, Plat } from '../level/types.ts';

/** What a thing's random looks grow from. */
const seedOf = (thing: Plat | Hazard): number => thing.seed;

/** Random choices that are the same every time for the same thing. `kind` keeps one use apart from another. */
export const looksOf = (thing: Plat | Hazard, kind: number): Rng => new Rng(seedOf(thing) * kind);
