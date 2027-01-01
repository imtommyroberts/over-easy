import { clamp, Rng } from '../../engine/math.ts';
import type { Surface } from '../../engine/surface.ts';
import { art, heightened, ledge, lengthened, nearest, SPANS, stand, strand, taper } from '../art/art.ts';
import type { LedgeId, RepeatId } from '../art/art.ts';
import { FIELD } from '../level/types.ts';
import type { Level, Plat, Section } from '../level/types.ts';

/**
 * The one tree, which every climb goes up. It stands straight through the woods and the town, and then leans
 * over and thins out until it is holding the nest.
 */
const MIDDLE = 160;
const GIRTH = { foot: 72, tip: 20 };

/** The middle of the trunk at world height `y`, and how wide it is there. */
export function trunkAt(level: Level, y: number): { x: number; w: number } {
  const sky = level.sections[level.sections.length - 1]!;
  const nest = level.plats.find((p) => p.look === 'nest' && p.goal >= 0);
  const u = clamp((sky.floor - y) / (sky.floor - sky.top), 0, 1);
  const x = nest ? nest.x + nest.w / 2 : MIDDLE;
  return { x: MIDDLE + (x - MIDDLE) * u ** 1.4, w: Math.round((GIRTH.foot + (GIRTH.tip - GIRTH.foot) * u) / 2) * 2 };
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

/** The trunk behind one climb. Somebody lives in it for as far as the town goes. */
export function paintTrunk(s: Surface, level: Level, sec: Section): void {
  const i = level.sections.indexOf(sec);
  const last = i === level.sections.length - 1;
  // Up to where the boughs under the nest begin to fork.
  const top = last ? sec.top + 30 : sec.top;
  taper(s, 'The woods/Great tree/Trunk', top, sec.floor, (y) => trunkAt(level, y));
  // In the town, whatever sticks out of the face of the trunk is somebody's doorstep.
  const face = level.plats.filter((p) => p.section === i && p.look !== 'floor' && inTrunk(level, p));
  const steps = i === 1 ? [{ x: MIDDLE, y: sec.floor }, ...face.filter((p) => p.look === 'sill').map((p) => ({ x: p.x + p.w / 2, y: p.y }))] : [];
  const rng = new Rng(11 + i);
  for (let y = sec.floor - 120; y > top + 60; y -= rng.int(80, 150)) {
    const { x, w } = trunkAt(level, y);
    if (w < 34) break;
    const off = rng.int(-w / 2 + 14, w / 2 - 14);
    if (steps.some((d) => y > d.y - 60 && y < d.y + 30) || face.some((p) => p.solid && y > p.y && y < p.y + p.h)) continue;
    stand(s, i === 1 ? rng.pick(['The town/Hill window/Round', 'The town/Hill window/Lit', 'The town/Hill window/Dark']) : 'The woods/Great tree/Knot', Math.round(x) + off, y);
  }
  if (i === 0) stand(s, 'The woods/Great tree/Roots', MIDDLE, sec.floor);
  for (const d of steps) stand(s, 'The tree/Front door/Shut', d.x, d.y);
}

/** A bough from `x`, `y` down to the trunk or the wall, holding up whatever is there. */
export function paintArm(s: Surface, level: Level, x: number, y: number, to = wallBy(level, x, y)): void {
  const away = Math.abs(to - x);
  if (away < 2) return;
  const arm: RepeatId = 'The tree/Limb/Arm';
  strand(s, arm, x, y, to, y + away * 1.15);
}

/** A bough that grew straight up until somebody sawed it off. Solid on every side, so it can be kicked. */
export function paintLimb(s: Surface, p: Plat): void {
  const { x, y, w, h } = p;
  const a = art('The tree/Limb/Bark');
  const wide = lengthened(a, w - SPANS['The tree/Limb/Bark'][0]);
  s.blit(heightened(wide, h - 9 - wide.h), x + w / 2 - wide.w / 2, y);
  ledge(s, 'The tree/Limb/Sawn top', x, y, w);
  ledge(s, 'The tree/Limb/Foot', x, y + h, w);
}

/** A bough growing out of a trunk (`side` says which end is attached). */
export function paintBranch(s: Surface, front: Surface, p: Plat, high: boolean): void {
  const sizes: LedgeId[] = high ? ['The sky/Branch/Short', 'The sky/Branch/Long'] : ['The woods/Branch/Short', 'The woods/Branch/Medium', 'The woods/Branch/Long'];
  ledge(s, nearest(p.w, sizes), p.x, p.y, p.w, p.side === 'r', front);
}

/** Bracket fungus on the face of the trunk. */
export function paintShelf(s: Surface, p: Plat): void {
  ledge(s, nearest(p.w, ['The woods/Bracket fungus/Small', 'The woods/Bracket fungus/Large']), p.x, p.y, p.w, p.seed % 2 === 1);
}

/** Whatever grows on the tree and keeps still, in any of the climbs. */
export function paintTreePieces(s: Surface, front: Surface, level: Level, plats: readonly Plat[]): void {
  const of = (look: string): Plat[] => plats.filter((p) => p.look === look);
  // Every arm before any limb, so that none of them crosses a side that can be kicked. Limbs in front of the trunk are the sides of a split in it.
  for (const p of of('limb')) if (!inTrunk(level, p)) paintArm(s, level, p.x + p.w / 2, p.y + p.h - 8, wallBy(level, p.side === 'l' ? p.x : p.x + p.w, p.y + p.h));
  for (const p of of('limb')) paintLimb(s, p);
  for (const p of of('shelf')) paintShelf(s, p);
  for (const p of of('branch')) paintBranch(s, front, p, p.section === level.sections.length - 1);
}
