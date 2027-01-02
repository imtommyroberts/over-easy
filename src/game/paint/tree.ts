import { clamp } from '../../engine/math.ts';
import type { Surface } from '../../engine/surface.ts';
import { art, ledge, row, slab, stand, strand, taper } from '../art/art.ts';
import { FIELD } from '../level/types.ts';
import type { Level, Plat, Section } from '../level/types.ts';

/**
 * The one tree, which every climb goes up. It stands straight through all three, and thins out in the sky until
 * it is holding the nest.
 */
const MIDDLE = FIELD / 2;
const GIRTH = { foot: 72, tip: 20 };

/** The middle of the trunk at world height `y`, and how wide it is there. */
export function trunkAt(level: Level, y: number): { x: number; w: number } {
  const sky = level.sections[level.sections.length - 1]!;
  const u = clamp((sky.floor - y) / (sky.floor - sky.top), 0, 1);
  return { x: MIDDLE, w: Math.round(GIRTH.foot + (GIRTH.tip - GIRTH.foot) * u) };
}

/** Whether the middle of something is in front of the trunk. */
const inTrunk = (level: Level, p: Plat): boolean => {
  const t = trunkAt(level, p.y);
  return Math.abs(p.x + p.w / 2 - t.x) < t.w / 2;
};

/** The nearest thing at world height `y` that something at `x` could be fixed to: the trunk, or the side of the climb. */
export function wallBy(level: Level, x: number, y: number): number {
  const t = trunkAt(level, y);
  if (Math.abs(x - t.x) <= t.w / 2) return x;
  const walled = y >= level.sections[level.sections.length - 1]!.floor;
  const walls = [t.x - t.w / 2, t.x + t.w / 2, ...(walled ? [0, FIELD] : [])];
  return walls.reduce((a, b) => (Math.abs(b - x) < Math.abs(a - x) ? b : a));
}

/** The trunk behind one climb. */
export function paintTrunk(s: Surface, level: Level, sec: Section): void {
  const i = level.sections.indexOf(sec);
  const last = i === level.sections.length - 1;
  // Up to the bowl of the nest, which hides the end of it.
  taper(s, 'The tree/Trunk/Bark', last ? sec.top + 14 : sec.top, sec.floor, (y) => trunkAt(level, y));
  if (i === 0) stand(s, 'The tree/Trunk/Roots', MIDDLE, sec.floor);
}

/** The boards at the foot of the town and of the sky, propped against the trunk. Either side of them is a long way down. */
export function paintDeck(s: Surface, level: Level, sec: Section): void {
  const deck = level.plats.find((p) => p.look === 'floor' && p.y === sec.floor);
  if (!deck) return;
  const id = 'The town/Boardwalk/Repeats sideways';
  const under = deck.y + art(id).h;
  for (const x of [deck.x + 6, deck.x + deck.w - 6]) paintStrut(s, level, x, under - 2, x < MIDDLE ? MIDDLE - GIRTH.foot / 2 : MIDDLE + GIRTH.foot / 2);
  row(s, id, deck.x, deck.x + deck.w, under);
}

/** A prop from `x`, `y` down to the trunk or the wall, holding up whatever is there. */
export function paintStrut(s: Surface, level: Level, x: number, y: number, to = wallBy(level, x, y)): void {
  const away = Math.abs(to - x);
  // Only slopes that come out even in pixels: one along for one down, or two for a long one.
  const from = { x: Math.round(x), y: Math.round(y) };
  const along = Math.round(to) - from.x;
  if (away > 3) strand(s, 'The town/Strut/Wooden', from.x, from.y, from.x + along, from.y + (Math.abs(along) <= 40 ? Math.abs(along) : Math.floor(Math.abs(along) / 2)));
}

/** A bough that grew straight up until somebody sawed it off. Solid on every side, so it can be kicked. */
export const paintLimb = (s: Surface, p: Plat): void => slab(s, 'The tree/Limb/Bark', p.x, p.y, p.w, p.h);

/** A bough growing out of a trunk (`side` says which end is attached). */
export const paintBranch = (s: Surface, front: Surface, p: Plat): void => ledge(s, 'The tree/Branch/Growing', p.x, p.y, p.w, p.side === 'r', front);

/** Whatever grows on the tree and keeps still, in any of the climbs. */
export function paintTreePieces(s: Surface, front: Surface, level: Level, plats: readonly Plat[]): void {
  const of = (look: string): Plat[] => plats.filter((p) => p.look === look);
  // Every prop before any limb, so that none of them crosses a side that can be kicked. Limbs in front of the trunk are the sides of a split in it.
  for (const p of of('limb')) {
    if (inTrunk(level, p)) continue;
    const foot = p.y + p.h;
    const [l, r] = [wallBy(level, p.x, foot), wallBy(level, p.x + p.w, foot)];
    // From the other side if a bucket goes up and down in the way.
    const busy = (to: number): boolean => plats.some((q) => q.path?.kind === 'lift' && q.x < Math.max(to, p.x) && q.x + q.w > Math.min(to, p.x + p.w) && foot < q.y + 60 && foot + 40 > q.y - q.path.rise);
    const [own, other] = p.side === 'l' ? [l, r] : [r, l];
    paintStrut(s, level, p.x + p.w / 2, foot - 6, busy(own) ? other : own);
  }
  for (const p of of('limb')) paintLimb(s, p);
  for (const p of of('peg')) ledge(s, 'The town/Plank/For standing on', p.x, p.y, p.w);
  for (const p of of('branch')) paintBranch(s, front, p);
}
