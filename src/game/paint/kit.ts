import { Rng } from '../../engine/math.ts';
import type { Hazard, Plat } from '../level/types.ts';

/** How far the clouds reach up in front of whoever stands on them: about to the waist of the egg, and never over its eyes. Only for show. */
export const COVER = 5;
/** The ledges that do so. */
export const cloudy = (p: Plat): boolean => p.look === 'cloud' || p.look === 'wisp' || p.look === 'storm';

/** What a thing's random looks grow from. */
const seedOf = (thing: Plat | Hazard): number => thing.seed;

/** Random choices that are the same every time for the same thing. `kind` keeps one use apart from another. */
export const looksOf = (thing: Plat | Hazard, kind: number): Rng => new Rng(seedOf(thing) * kind);
