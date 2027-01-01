import { Rng } from '../../engine/math.ts';
import type { Surface } from '../../engine/surface.ts';
import { art, column, fill, ledge, nearest, row, stand, stretch } from '../art/art.ts';
import type { Plat, Section } from '../level/types.ts';

/** The middle of the great trunk. */
const TRUNK = 160;

/** Everything behind the platforms. */
export function paintForestBackdrop(s: Surface, sec: Section): void {
  const rng = new Rng(11);
  const top = sec.top + 6;
  // Two spindly trees that hold up the nest boxes.
  for (const x of [64, 264]) column(s, 'The woods/Thin tree/Repeats upwards', x, top, sec.floor);
  column(s, 'The woods/Great tree/Trunk', TRUNK, top, sec.floor);
  stand(s, 'The woods/Great tree/Roots', TRUNK, sec.floor);
  for (let y = sec.floor - 110; y > top; y -= rng.int(90, 170)) stand(s, 'The woods/Great tree/Knot', TRUNK + rng.int(-18, 18), y + 9);
}

/** The neighbouring trees that wall the forest in. Kickable, so they get a hard edge. */
export function paintForestEdges(s: Surface, sec: Section, margin: number, field: number): void {
  const wide = art('The woods/Edge tree/Bark').w;
  for (const right of [false, true]) {
    fill(s, 'The woods/Edge tree/Deep bark', right ? field : -margin, sec.top, margin, sec.floor - sec.top);
    column(s, 'The woods/Edge tree/Bark', right ? field + wide / 2 : -wide / 2, sec.top, sec.floor, !right);
  }
}

export function paintForestFloor(s: Surface, front: Surface, sec: Section, margin: number, field: number): void {
  const y = sec.floor;
  row(s, 'The woods/Forest floor/Repeats sideways', -margin, field + margin, y + 120);
  // In front, so feet sink into it a little.
  row(front, 'The woods/Grass/In front', -margin, field + margin, y);
  stand(s, 'The woods/Stump/Owl perch', 112, y + 1);
}

/** A bough growing out of a trunk (`side` says which end is attached). */
export function paintBranch(s: Surface, front: Surface, p: Plat): void {
  ledge(s, nearest(p.w, ['The woods/Branch/Short', 'The woods/Branch/Long']), p.x, p.y, p.w, p.side === 'r', front);
}

/** Bracket fungus on the face of the trunk, or the floor of the hollow. */
export function paintShelf(s: Surface, p: Plat): void {
  ledge(s, p.w > 60 ? 'The woods/Hollow/Floor' : nearest(p.w, ['The woods/Bracket fungus/Small', 'The woods/Bracket fungus/Large']), p.x, p.y, p.w, p.seed % 2 === 1);
}

/** Inside-out tree: the walls you kick between. */
export function paintHollow(s: Surface, walls: readonly Plat[], floor: Plat | undefined): void {
  const l = walls.filter((p) => p.side === 'l');
  const r = walls.filter((p) => p.side === 'r');
  if (l.length && r.length) {
    // Gaps between one piece of wall and the next are holes to climb out of. It is all one hollow behind them.
    const left = Math.max(...l.map((p) => p.x + p.w));
    const top = Math.min(...walls.map((p) => p.y));
    const deepest = Math.max(...walls.map((p) => p.y + p.h));
    const bottom = floor && floor.y > top ? Math.max(floor.y, deepest) : deepest;
    fill(s, 'The woods/Hollow/Inside', left, top, Math.min(...r.map((p) => p.x)) - left, bottom - top);
  }
  for (const p of walls) {
    fill(s, 'The woods/Hollow/Wall', p.x, p.y, p.w, p.h);
    stand(s, 'The woods/Hollow/Splintered top', p.x + p.w / 2, p.y + 2);
    stand(s, 'The woods/Hollow/Wall foot', p.x + p.w / 2, p.y + p.h);
  }
}

export function paintLog(s: Surface, p: Plat): void {
  stretch(s, 'The woods/Log/Fallen', p.x + p.w / 2, p.y + p.h, p.w - 42, p.h - 14);
}

export function paintStump(s: Surface, p: Plat): void {
  stretch(s, 'The woods/Stump/Big', p.x + p.w / 2, p.y + p.h, p.w - 42, p.h - 34);
}

/** A bird box nailed to a spindly tree. You stand on its lid. */
export function paintNestbox(s: Surface, p: Plat): void {
  stretch(s, 'The woods/Nest box/Nailed up', p.x + p.w / 2, p.y + 24, p.w - 24, 0);
}

/** The leafy ceiling that is also the floor of the town. */
export function paintCanopy(s: Surface, sec: Section, margin: number, field: number): void {
  row(s, 'The woods/Canopy/Repeats sideways', -margin, field + margin, sec.top + 46);
}

/** A few trees a long way off. */
export function paintFarForest(near: Surface, y0: number, y1: number): void {
  const rng = new Rng(3);
  const tall = art('The woods/Distant tree/Broken lines').h;
  // Each starts somewhere else, so that neighbours do not match.
  for (let x = 30; x < near.w; x += rng.int(70, 110)) column(near, 'The woods/Distant tree/Broken lines', x, y0, y1 + rng.int(0, tall - 1));
}

/** What is there only because the level says so. */
export function paintForestPieces(s: Surface, front: Surface, plats: readonly Plat[]): void {
  const of = (look: string): Plat[] => plats.filter((p) => p.look === look);
  paintHollow(s, of('bark'), of('shelf').find((p) => p.w > 60));
  for (const p of of('shelf')) paintShelf(s, p);
  for (const p of of('branch')) paintBranch(s, front, p);
  for (const p of of('nestbox')) paintNestbox(s, p);
  for (const p of of('log')) paintLog(s, p);
  for (const p of of('stump')) paintStump(s, p);
}
