import { Builder } from './builder.ts';
import { LAYOUT } from './layout.ts';
import { isThing, KINDS, readClimb } from './things.ts';
import type { Line } from './things.ts';
import type { Level } from './types.ts';

export type ClimbKey = keyof typeof LAYOUT;

/**
 * The climbs from the bottom up. Their heights and floors are part of the scenery. The names are for whoever
 * works on them: players see the ones in `text.ts`.
 */
export const CLIMBS: readonly { key: ClimbKey; name: string; height: number; spawnX: number; walled: boolean }[] = [
  { key: 'woods', name: 'The woods', height: 1710, spawnX: 70, walled: true },
  { key: 'town', name: 'The town', height: 2000, spawnX: 60, walled: true },
  { key: 'sky', name: 'The sky', height: 2100, spawnX: 70, walled: false },
];

export const readLayout = (layout: Record<ClimbKey, string>): Line[][] => CLIMBS.map((c, i) => readClimb(layout[c.key], i));

export function buildLevel(climbs: readonly (readonly Line[])[] = readLayout(LAYOUT)): Level {
  const b = new Builder();
  CLIMBS.forEach((c, i) => {
    b.section(c.height, c.spawnX, c.walled);
    for (const t of climbs[i]!) if (isThing(t)) KINDS.get(t.look)!.build(b, t);
  });
  b.finish('nest', 128, 64);
  return b.done();
}
