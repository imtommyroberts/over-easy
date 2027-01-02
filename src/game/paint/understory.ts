import { Rng } from '../../engine/math.ts';
import type { Surface } from '../../engine/surface.ts';
import { art, column, fill, ledge, row, slab, stand } from '../art/art.ts';
import type { RepeatId } from '../art/art.ts';
import { style } from '../art/style.ts';
import type { Plat, Section } from '../level/types.ts';

/** The neighbouring trees that wall the forest in. They can be kicked, so they have an outline. */
export function paintForestEdges(s: Surface, sec: Section, margin: number, field: number): void {
  const wide = art('The woods/Edge tree/Bark').w;
  for (const right of [false, true]) {
    fill(s, 'The woods/Edge tree/In the dark', right ? field : -margin, sec.top, margin, sec.floor - sec.top);
    column(s, 'The woods/Edge tree/Bark', right ? field + wide / 2 : -wide / 2, sec.top, sec.floor, right);
  }
}

export function paintForestFloor(s: Surface, front: Surface, sec: Section, margin: number, field: number): void {
  const y = sec.floor;
  row(s, 'The woods/Forest floor/Repeats sideways', -margin, field + margin, y + art('The woods/Forest floor/Repeats sideways').h);
  // In front, so that feet sink into it a little.
  row(front, 'The woods/Grass/In front', -margin, field + margin, y + 2);
  // The owl's stump.
  slab(s, 'The tree/Limb/Bark', 99, y - 10, 26, 11);
}

/** The leafy ceiling that is also the floor of the town. */
export function paintCanopy(s: Surface, sec: Section, margin: number, field: number): void {
  const id = 'The woods/Canopy/Repeats sideways';
  row(s, id, -margin, field + margin, sec.top + 8 + art(id).h);
}

/** Distant trunks, drawn into the slow parallax layers. */
export function paintFarForest(far: Surface, near: Surface, y0f: number, y1f: number, y0n: number, y1n: number, ground: number): void {
  const rng = new Rng(3);
  const tree = (s: Surface, id: RepeatId, x: number, y0: number, y1: number): void => {
    // Each starts somewhere else, so that neighbours do not match.
    column(s, id, x, y0, y1 + rng.int(0, art(id).h - 1), rng.chance(0.5));
  };
  for (let x = 0; x < far.w; x += rng.int(34, 66)) tree(far, 'The woods/Distant tree/Far', x, y0f, y1f);
  for (let x = 14; x < near.w; x += rng.int(90, 150)) tree(near, 'The woods/Distant tree/Near', x, y0n, y1n);
  row(near, 'The woods/Bushes/Repeats sideways', 0, near.w, ground + 64);
}

/** What is there only because the level says so. */
export function paintForestPieces(s: Surface, plats: readonly Plat[]): void {
  for (const p of plats) {
    if (p.look === 'nestbox') slab(s, 'The town/Crate/Wooden', p.x, p.y, p.w, 20);
    else if (p.look === 'log') ledge(s, 'The woods/Log/Fallen', p.x, p.y, p.w);
    else if (p.look === 'stump' && style.bits === 8) stand(s, 'The woods/Chest of drawers/Emptied', p.x + p.w / 2, p.y + p.h);
    else if (p.look === 'stump') slab(s, 'The tree/Limb/Bark', p.x, p.y, p.w, p.h);
  }
}
