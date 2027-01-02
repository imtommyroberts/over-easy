import { Rng } from '../../engine/math.ts';
import type { Surface } from '../../engine/surface.ts';
import { art, column, fill, ledge, row, slab, stand, strand, unlit } from '../art/art.ts';
import type { Level, Plat, Section } from '../level/types.ts';
import { looksOf } from './kit.ts';
import { paintStrut, paintTreePieces, paintTrunk, wallBy } from './tree.ts';

/** The town's name, and how far up from the square it hangs. */
export const NAME_BOARD = { art: 'The town/Name board/Upper Perching', x: 136.5, up: 105 } as const;

/** Rows of roofs in the distance, and the sky above them. */
export function paintFarTown(far: Surface, near: Surface, f0: number, f1: number, n0: number, n1: number): void {
  const rng = new Rng(12);
  for (let i = 0; i < 60; i++) stand(far, 'The town/Star/Twinkling', rng.int(0, far.w) + 0.5, rng.int(f0 + 140, f1));
  stand(far, 'The town/Moon/Full', 362, Math.round(f0 + (f1 - f0) * 0.46) + 34);

  // Tall thin houses, fewer of them the higher you look, until there is only sky.
  const roof = art('The town/Distant house/Roof');
  const storey = art('The town/Distant house/Wall').h;
  const n = 18;
  for (let i = 0; i < n; i++) {
    const x = Math.round(((i * 0.618034) % 1) * (near.w + 20));
    const eaves = Math.round(n0 + (n1 - n0) * (0.03 + 0.9 * (i / n) ** 0.8)) + roof.h;
    // Counted down from the eaves, so that the windows line up with them.
    column(near, 'The town/Distant house/Wall', x, eaves, eaves + Math.ceil((n1 + 110 - eaves) / storey) * storey);
    stand(near, 'The town/Distant house/Roof', x, eaves);
  }
}

/** The houses over the road, when they are on the same layer as the climb: where each is, and how much of the climb it reaches up. */
const OVER_THE_ROAD = [[26, 0.7], [292, 0.84]] as const;
/** The street behind that, nearly lost in the fog. */
const FURTHER_OFF = [[78, 0.9], [110, 0.24], [214, 0.3], [244, 0.93]] as const;

export function paintTownBehind(s: Surface, sec: Section): void {
  const tall = sec.floor - sec.top;
  const wall = 'The town/Distant house/Wall';
  const rng = new Rng(7);
  const further = 'The town/Far house/Wall';
  FURTHER_OFF.forEach(([x, up], i) => {
    // Whole storeys, for the roof to fit on the highest.
    const eaves = sec.floor + i * 23 - Math.round((tall * up) / art(further).h) * art(further).h;
    fill(s, further, x - art(further).w / 2, eaves, art(further).w, sec.floor - eaves, 0, -i * 23);
    stand(s, 'The town/Far house/Roof', x, eaves);
  });
  OVER_THE_ROAD.forEach(([x, up], i) => {
    // Whole storeys, so that the top one has its windows. Their floors are not level with each other.
    const down = [0, 19][i]!;
    const eaves = sec.floor - Math.round((tall * up) / art(wall).h) * art(wall).h + down;
    fill(s, wall, x - art(wall).w / 2, eaves, art(wall).w, sec.floor - eaves, 0, -down);
    // About half of them have nobody in, or the houses look printed.
    const floor = art(wall).h / 2;
    let lit = false;
    for (let y = eaves; y < sec.floor; y += floor) {
      lit = rng.chance(lit ? 0.35 : 0.65);
      if (!lit) unlit(s, x - art(wall).w / 2, y, art(wall).w, Math.min(floor, sec.floor - y));
    }
    stand(s, 'The town/Distant house/Roof', x, eaves, { flip: i % 2 === 1 });
  });
}

/** The houses at either side. They can be kicked, so they have an outline. */
export function paintTownEdges(s: Surface, sec: Section, margin: number, field: number): void {
  const rng = new Rng(52);
  const corner = art('The town/House/Corner').w / 2;
  for (const right of [false, true]) {
    const x0 = right ? field : -margin;
    fill(s, 'The town/House/Boards', x0, sec.top, margin, sec.floor - sec.top);
    for (let y = sec.floor - rng.int(96, 170); y > sec.top; y -= rng.int(96, 170)) row(s, 'The town/House/Eaves', x0, x0 + margin, y);
    for (let k = 0; k < 3; k++) for (let y = sec.floor - 26 - k * 17; y > sec.top + 30; y -= rng.int(62, 96)) {
      const d = 19 + k * 44;
      stand(s, rng.chance(0.55) ? 'The town/Window/Lit' : 'The town/Window/Dark', right ? field + d : -d, y);
    }
    column(s, 'The town/House/Corner', right ? field + corner : -corner, sec.top, sec.floor, right);
  }
}

export function paintBoardwalk(s: Surface, sec: Section, margin: number, field: number): void {
  const id = 'The town/Boardwalk/Repeats sideways';
  row(s, id, -margin, field + margin, sec.floor + art(id).h);
  // Name board, strung over the square.
  stand(s, NAME_BOARD.art, NAME_BOARD.x, sec.floor - NAME_BOARD.up);
}

/** A house built out in the boughs, with its ridge to stand on. */
export function paintTreehouse(s: Surface, level: Level, p: Plat): void {
  const cx = p.x + p.w / 2;
  paintStrut(s, level, cx, p.y + 52);
  ledge(s, 'The town/Treehouse/Walls', p.x, p.y + 18, p.w);
  stand(s, looksOf(p, 131).chance(0.7) ? 'The town/Window/Lit' : 'The town/Window/Dark', cx + 0.5, p.y + 42);
  ledge(s, 'The town/Treehouse/Roof', p.x, p.y, p.w);
}

/** A plank, on a post if there is something not far below for it to stand on, and otherwise on a prop. */
export function paintLamp(s: Surface, level: Level, p: Plat, foot: number): void {
  const cx = p.x + p.w / 2;
  if (foot - p.y < 90) column(s, 'The town/Strut/Wooden', cx, p.y + 12, foot);
  else paintStrut(s, level, cx, p.y + 10);
  ledge(s, 'The town/Plank/For standing on', p.x, p.y, p.w);
}

/** What holds up something flat that is fixed to the trunk or a house at one end. */
function paintShelf(s: Surface, level: Level, p: Plat): void {
  const wall = wallBy(level, p.x + p.w / 2, p.y);
  // A sign has nothing behind its chains to hide the end of a prop.
  if (p.look === 'sign' && (wall <= p.x || wall >= p.x + p.w)) return paintStrut(s, level, wall <= p.x ? p.x : p.x + p.w, p.y + 9, wall);
  if (wall <= p.x) paintStrut(s, level, p.x + p.w * 0.7, p.y + 5, wall);
  else if (wall >= p.x + p.w) paintStrut(s, level, p.x + p.w * 0.3, p.y + 5, wall);
}

/** The wheel over a bucket, on a bar from the nearest wall. */
export function paintPulley(s: Surface, level: Level, p: Plat): void {
  if (p.path?.kind !== 'lift') return;
  const x = Math.round(p.x + p.w / 2);
  const y = Math.round(p.y - p.path.rise - 41);
  const hub = y - Math.round(art('The town/Washing line/Wheel').h / 2);
  strand(s, 'The town/Strut/Wooden', x, hub, wallBy(level, x, hub), hub);
  stand(s, 'The town/Washing line/Wheel', x, y);
}

/** Everything in the town that stands still, back to front. */
export function paintTown(s: Surface, front: Surface, level: Level, sec: Section, margin: number, field: number, backdrop = true): void {
  const all = level.plats.filter((p) => level.sections[p.section] === sec);
  const of = (look: string): Plat[] => all.filter((p) => p.look === look);
  /** The next thing down from here, for poles to stand on. */
  const footing = (x: number, y: number): number => {
    let best = sec.floor;
    for (const p of all) if (!p.path && p.kind === 'still' && p.look !== 'edge' && p.look !== 'floor' && x > p.x + 2 && x < p.x + p.w - 2 && p.y > y + 24 && p.y < best) best = p.y;
    return best;
  };
  if (backdrop) {
    paintTrunk(s, level, sec);
    paintTownEdges(s, sec, margin, field);
  }
  // Houses first, from the top, so that a lower roof is in front of the walls above it.
  for (const p of of('roof').sort((a, b) => a.y - b.y)) paintTreehouse(s, level, p);
  for (const look of ['washing', 'wire']) for (const p of of(look)) for (const x of [p.x, p.x + p.w]) paintStrut(s, level, x, p.y + 4);
  paintTreePieces(s, front, level, all);
  for (const p of of('lamp')) paintLamp(s, level, p, footing(p.x + p.w / 2, p.y));
  if (backdrop) paintBoardwalk(s, sec, margin, field);
  for (const p of of('awning')) {
    // The lowest awning on the square shades a stall.
    const stall = sec.floor - p.y < 70 && p.w > 50;
    if (stall) stand(s, 'The town/Seed stall/Table', p.x + p.w / 2, sec.floor);
    for (const x of [p.x + 3, p.x + p.w - 3]) {
      if (stall) column(s, 'The town/Strut/Wooden', x, p.y + 6, sec.floor);
      else paintStrut(s, level, x, p.y + 8);
    }
  }
  for (const look of ['sign', 'sill', 'balcony']) for (const p of of(look)) paintShelf(s, level, p);
  for (const p of of('sign')) ledge(s, 'The town/Shop sign/Hanging', p.x, p.y, p.w);
  for (const p of of('crate')) slab(s, 'The town/Crate/Wooden', p.x, p.y, p.w, p.h);
  for (const p of of('balcony')) ledge(s, 'The town/Balcony/For standing on', p.x, p.y, p.w, p.side === 'r');
  for (const p of of('bucket')) paintPulley(s, level, p);
  for (const look of ['bridge', 'sill', 'peg']) for (const p of of(look)) ledge(s, 'The town/Plank/For standing on', p.x, p.y, p.w);
}
