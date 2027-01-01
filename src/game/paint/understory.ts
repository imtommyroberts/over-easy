import { Rng } from '../../engine/math.ts';
import type { Surface } from '../../engine/surface.ts';
import { art, column, fill, row, stand, stretch } from '../art/art.ts';
import type { RepeatId } from '../art/art.ts';
import { FIELD } from '../level/types.ts';
import type { Plat, Section } from '../level/types.ts';

/** Everything behind the platforms but the great tree. */
export function paintForestBackdrop(s: Surface, sec: Section, plats: readonly Plat[]): void {
  const top = sec.top + 6;
  // Spindly trees, for as long as there is a nest box to hold up.
  for (const x of [64, 264]) if (plats.some((p) => p.look === 'nestbox' && Math.abs(p.x + p.w / 2 - x) < 16)) column(s, 'The woods/Thin tree/Repeats upwards', x, top, sec.floor);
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
  for (const x of [92, 108, 214, 232]) stand(s, 'The woods/Forest floor/Root', x + (x < FIELD / 2 ? -6.5 : 7.5), y + 11, { flip: x < FIELD / 2 });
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
export function paintForestPieces(s: Surface, plats: readonly Plat[]): void {
  const of = (look: string): Plat[] => plats.filter((p) => p.look === look);
  for (const p of of('nestbox')) paintNestbox(s, p);
  for (const p of of('log')) paintLog(s, p);
  for (const p of of('stump')) paintStump(s, p);
}
