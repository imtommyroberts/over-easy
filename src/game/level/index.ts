import { Builder } from './builder.ts';
import type { Deck } from './builder.ts';
import { LAYOUT } from './layout.ts';
import { isThing, KINDS, readClimb } from './things.ts';
import type { Line } from './things.ts';
import { FIELD } from './types.ts';
import type { Level } from './types.ts';

export type ClimbKey = keyof typeof LAYOUT;

/**
 * The climbs from the bottom up. Their heights and floors are part of the scenery. The names are for whoever
 * works on them: players see the ones in `text.ts`. They are one climb as far as the player is concerned: a bad
 * fall misses the `deck` at the foot of the town or the sky, and carries on into whatever is below.
 */
export const CLIMBS: readonly { key: ClimbKey; name: string; height: number; spawnX: number; walled: boolean; deck: Deck | null }[] = [
  { key: 'woods', name: 'The woods', height: 2140, spawnX: 70, walled: true, deck: null },
  { key: 'town', name: 'The town', height: 2400, spawnX: 92, walled: true, deck: { x: 72, w: 190 } },
  { key: 'sky', name: 'The sky', height: 2310, spawnX: 92, walled: false, deck: { x: 44, w: 232 } },
];

export const readLayout = (layout: Record<ClimbKey, string>): Line[][] => CLIMBS.map((c, i) => readClimb(layout[c.key], i));

/** The first climb, with nothing in the others. They are still there, so that it is exactly the same climb. */
export const firstClimb = (): Level => buildLevel(readLayout(LAYOUT).map((climb, i) => (i ? [] : climb)));

export function buildLevel(climbs: readonly (readonly Line[])[] = readLayout(LAYOUT), heights: readonly number[] = CLIMBS.map((c) => c.height)): Level {
  const b = new Builder();
  CLIMBS.forEach((c, i) => {
    b.section(heights[i]!, c.spawnX, c.walled, c.deck);
    for (const t of climbs[i]!) if (isThing(t)) KINDS.get(t.look)!.build(b, t);
  });
  // On top of the tree, in the middle.
  b.finish('nest', FIELD / 2 - 32, 64);
  return b.done();
}
