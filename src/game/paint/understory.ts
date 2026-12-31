import { Rng } from '../../engine/math.ts';
import type { Surface } from '../../engine/surface.ts';
import { art, column, fill, ledge, nearest, row, stand, stretch } from '../art/art.ts';
import type { RepeatId } from '../art/art.ts';
import type { Plat, Section } from '../level/types.ts';

/** The middle of the great trunk. */
const TRUNK = 160;

/** Everything behind the platforms. */
export function paintForestBackdrop(s: Surface, sec: Section): void {
  const rng = new Rng(11);
  const top = sec.top + 6;
  // Two spindly trees that hold up the nest boxes.
  column(s, 'The woods/Thin tree/Repeats upwards', 64, top, sec.floor);
  column(s, 'The woods/Thin tree/Repeats upwards', 264, top, sec.floor, true);
  column(s, 'The woods/Great tree/Trunk', TRUNK, top, sec.floor);
  stand(s, 'The woods/Great tree/Roots', TRUNK, sec.floor);
  for (let y = sec.floor - 110; y > top; y -= rng.int(90, 170)) stand(s, 'The woods/Great tree/Knot', TRUNK + rng.int(-18, 18), y + 9);
}

/** The neighbouring trees that wall the forest in. Kickable, so they get a hard bright edge. */
export function paintForestEdges(s: Surface, sec: Section, margin: number, field: number): void {
  const rng = new Rng(23);
  const wide = art('The woods/Edge tree/Bark').w;
  for (const right of [false, true]) {
    fill(s, 'The woods/Edge tree/Deep bark', right ? field : -margin, sec.top, margin, sec.floor - sec.top);
    column(s, 'The woods/Edge tree/Bark', right ? field + wide / 2 : -wide / 2, sec.top, sec.floor, !right);
    for (let y = sec.top + 80; y < sec.floor - 90; y += rng.int(120, 210)) {
      const deep = rng.int(13, 18);
      stand(s, 'The woods/Edge tree/Knot', right ? field + deep : -1 - deep, y + 10);
    }
  }
}

export function paintForestFloor(s: Surface, front: Surface, sec: Section, margin: number, field: number): void {
  const y = sec.floor;
  row(s, 'The woods/Forest floor/Repeats sideways', -margin, field + margin, y + 120);
  // Roots breaking the surface, stones, one fossil nobody will notice.
  for (const x of [92, 108, 214, 232]) stand(s, 'The woods/Forest floor/Root', x + (x < TRUNK ? -6.5 : 7.5), y + 11, { flip: x < TRUNK });
  stand(s, 'The woods/Forest floor/Big stone', 48, y + 39);
  stand(s, 'The woods/Forest floor/Small stone', 262, y + 25);
  // Grass: mostly in front, so feet sink into it a little.
  row(s, 'The woods/Grass/Behind', -margin, field + margin, y);
  row(front, 'The woods/Grass/In front', -margin, field + margin, y);
  // The owl's stump.
  stand(s, 'The woods/Stump/Owl perch', 112, y + 1);
  for (const [x, tall] of [[18, 9], [30, 7], [134, 8], [246, 10], [256, 7], [302, 9]] as const) {
    column(s, 'The woods/Flower/Stem', x + 0.5, y - tall, y);
    stand(s, 'The woods/Flower/Head', x + 0.5, y - tall + 1);
  }
}

/** A bough growing out of a trunk (`side` says which end is attached). */
export function paintBranch(s: Surface, front: Surface, p: Plat): void {
  ledge(s, nearest(p.w, ['The woods/Branch/Short', 'The woods/Branch/Medium', 'The woods/Branch/Long']), p.x, p.y, p.w, p.side === 'r', front);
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
  stretch(s, 'The woods/Log/Fallen', p.x + p.w / 2, p.y + p.h, p.w - 42, 0);
}

export function paintStump(s: Surface, p: Plat): void {
  stretch(s, 'The woods/Stump/Big', p.x + p.w / 2 - 3.5, p.y + p.h, p.w - 42, 0);
}

/** A bird box nailed to a spindly tree. You stand on its lid. */
export function paintNestbox(s: Surface, p: Plat): void {
  const small = p.w < 23;
  stretch(s, small ? 'The woods/Nest box/Small' : 'The woods/Nest box/Large', p.x + p.w / 2, p.y + 24, p.w - (small ? 22 : 24), 0);
}

/** The leafy ceiling that is also the floor of the town. */
export function paintCanopy(s: Surface, sec: Section, margin: number, field: number): void {
  row(s, 'The woods/Canopy/Repeats sideways', -margin, field + margin, sec.top + 46);
}

/** Distant trunks, drawn into the slow parallax layers. */
export function paintFarForest(far: Surface, near: Surface, y0f: number, y1f: number, y0n: number, y1n: number, ground: number): void {
  const rng = new Rng(3);
  const tree = (s: Surface, id: RepeatId, x: number, y0: number, y1: number): void => {
    // Each starts somewhere else, so that neighbours do not match.
    const tall = art(id).h;
    column(s, id, x, y0, y1 + rng.int(0, tall - 1), rng.chance(0.5));
  };
  for (let x = 0; x < far.w; x += rng.int(28, 56)) tree(far, rng.chance(0.55) ? 'The woods/Distant tree/Slim' : 'The woods/Distant tree/Stout', x, y0f, y1f);
  for (let x = 14; x < near.w; x += rng.int(90, 150)) tree(near, 'The woods/Distant tree/Leafy', x, y0n, y1n);
  row(near, 'The woods/Undergrowth/Repeats sideways', 0, near.w, ground + 24);
  fill(near, 'The woods/Undergrowth/Deep', 0, ground + 24, near.w, y1n - ground - 24);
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
