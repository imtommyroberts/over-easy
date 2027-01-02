import { Rng } from '../../engine/math.ts';
import type { Surface } from '../../engine/surface.ts';
import { art, column, fill, ledge, nearest, row, stand, strand, stretch } from '../art/art.ts';
import type { SpriteId } from '../art/art.ts';
import type { Level, Plat, Section } from '../level/types.ts';
import { looksOf } from './kit.ts';
import { paintArm, paintTreePieces, paintTrunk, wallBy } from './tree.ts';

/** The town's name, and how far up from the square it hangs. */
export const NAME_BOARD = { art: 'The town/Name board/Upper Perching', x: 136.5, up: 93 } as const;

/** Head and shoulders of somebody at home, for windows and holes. */
function resident(s: Surface, x: number, y: number, dir: number): void {
  stand(s, 'The town/Neighbour/At a window', x + dir * 0.5, y + 6, { flip: dir < 0 });
}

/** Rows of roofs in the distance, and the sky above them. */
export function paintFarTown(far: Surface, near: Surface, f0: number, f1: number, n0: number, n1: number): void {
  const rng = new Rng(12);
  for (let i = 0; i < 150; i++) {
    const x = rng.int(0, far.w) + 0.5;
    const y = rng.int(f0 + 140, f1);
    const kind = rng.chance(0.06) ? 'Twinkling' : rng.chance(0.3) ? 'Bright' : 'Faint';
    stand(far, `The town/Star/${kind}`, x, y + (kind === 'Twinkling' ? 2 : 1));
  }
  stand(far, 'The town/Moon/Full', 362, Math.round(f0 + (f1 - f0) * 0.46) + 34);

  // Tall thin houses, fewer of them the higher you look, until there is only sky.
  const n = 26;
  for (let i = 0; i < n; i++) {
    const x = Math.round(((i * 0.618034) % 1) * (near.w + 20));
    const size = rng.pick(['Narrow', 'Medium', 'Wide'] as const);
    const top = Math.round(n0 + (n1 - n0) * (0.03 + 0.9 * (i / n) ** 0.8));
    const roof = art(`The town/Distant roof/${size}`);
    const eaves = top + roof.h;
    // Counted down from the eaves, so that the windows line up with them.
    const wall = `The town/Distant house/${size}` as const;
    const storey = art(wall).h;
    column(near, wall, x, eaves, eaves + Math.ceil((n1 + 110 - eaves) / storey) * storey);
    stand(near, `The town/Distant roof/${size}`, x, eaves);
  }
}

const WALLS = ['The town/Wall/Boards', 'The town/Wall/Shingles', 'The town/Wall/Bricks', 'The town/Wall/Boards', 'The town/Wall/Plaster'] as const;

export function paintTownEdges(s: Surface, sec: Section, margin: number, field: number): void {
  const rng = new Rng(52);
  for (const right of [false, true]) {
    const x0 = right ? field : -margin;
    const inX = (d: number, w: number): number => (right ? field + d : -d - w);
    let y = sec.floor;
    while (y > sec.top) {
      const h = Math.min(rng.int(96, 170), y - sec.top);
      fill(s, rng.pick(WALLS), x0, y - h, margin, h);
      for (let k = 0; k < 3; k++) {
        const d = 9 + k * 44 + rng.int(0, 8);
        for (let wy = y - h + 22; wy < y - 26; wy += rng.int(40, 58)) {
          if (rng.chance(0.16)) continue;
          const lit = rng.chance(0.62);
          if (rng.chance(0.4)) {
            const cx = inX(d, 14) + 7;
            stand(s, lit ? 'The town/Round window/Lit' : 'The town/Round window/Dark', cx, wy + 15);
            if (lit && rng.chance(0.6)) resident(s, cx, wy + 8, right ? -1 : 1);
            stand(s, 'The town/Round window/Perch', cx, wy + 20);
          } else {
            const wx = inX(d, 11);
            stand(s, lit ? 'The town/Window/Lit' : 'The town/Window/Dark', wx + 5.5, wy + 16);
            if (lit && rng.chance(0.4)) resident(s, wx + 5, wy + 8, right ? -1 : 1);
            stand(s, 'The town/Window/Sill', wx + 5.5, wy + 19);
          }
        }
      }
      // Eaves between one house and the next.
      row(s, 'The town/Eaves/Repeats sideways', x0, x0 + margin, y - h + 4);
      y -= h;
    }
    column(s, 'The town/Wall/Corner', right ? field + 0.5 : -0.5, sec.top, sec.floor);
  }
}

export function paintBoardwalk(s: Surface, front: Surface, sec: Section, margin: number, field: number): void {
  const rng = new Rng(61);
  const y = sec.floor;
  row(s, 'The town/Boardwalk/Repeats sideways', -margin, field + margin, y + 18);
  // The forest poking through the planks.
  for (let x = -margin; x < field + margin; x += rng.int(18, 50)) stand(rng.chance(0.5) ? front : s, rng.chance(0.5) ? 'The woods/Leaves/Sprig' : 'The woods/Leaves/Tuft', x, y + 2);
  // Name board, strung over the square.
  stand(s, NAME_BOARD.art, NAME_BOARD.x, y - NAME_BOARD.up);
}

/** A house built out in the boughs, with its ridge to stand on. An arm of the tree holds it up. */
export function paintTreehouse(s: Surface, level: Level, p: Plat): void {
  const rng = looksOf(p, 131);
  const { x, y, w } = p;
  const cx = x + w / 2;
  paintArm(s, level, cx, y + 72);
  ledge(s, rng.chance(0.5) ? 'The town/Hill house/Boards' : 'The town/Hill house/Bricks', x, y + 16, w);
  ledge(s, 'The town/Hill house/Roof', x, y + 3, w);
  const pane = (at: number, bottom: number, lit: boolean): void => stand(s, lit ? 'The town/Hill window/Lit' : 'The town/Hill window/Dark', at, bottom);
  const wy = y + 26;
  if (rng.chance(0.5)) stand(s, 'The town/Hill window/Round', cx, wy + 13);
  else for (const i of [-8, 8]) pane(cx + i, wy + 12, rng.chance(0.75));
  pane(cx, wy + 36, rng.chance(0.4));
  if (rng.chance(0.6)) stand(s, 'The town/Hill house/Chimney', cx + rng.pick([-1, 1]) * (w / 2 + 3) + 0.5, y + 7);
}

export function paintSill(s: Surface, front: Surface, p: Plat): void {
  ledge(s, 'The town/Sill/For standing on', p.x, p.y, p.w, p.side === 'r');
  // A pot of something, tucked against the wall and out of the way.
  if (looksOf(p, 91).chance(0.7)) stand(front, 'The town/Flowerpot/On the sill', p.side === 'l' ? p.x + 5 : p.x + p.w - 5, p.y);
}

/** A lamp, on a post if there is something not far below for it to stand on, and otherwise on a bracket. */
export function paintLamp(s: Surface, level: Level, p: Plat, foot: number): void {
  const cx = p.x + p.w / 2;
  if (foot - p.y < 90) {
    column(s, 'The town/Lamp/Post', cx, p.y + 14, foot);
    stand(s, 'The town/Lamp/Foot', cx, foot);
  } else paintBracket(s, level, p);
  stand(s, 'The town/Lamp/Lantern', cx, p.y + 14);
}

/** What holds up a lamp or a sign that hangs beside the trunk or a house. */
function paintBracket(s: Surface, level: Level, p: Plat): void {
  const wall = wallBy(level, p.x + p.w / 2, p.y);
  const from = wall > p.x ? p.x + p.w : wall;
  const long = wall > p.x ? wall - from : p.x - wall;
  if (long > 3) ledge(s, 'The town/Shop sign/Bracket', from, p.y, long);
}

/** A prop from a loose end down to the nearest wall. Everything in the town is fixed to the tree or to a house. */
function paintStrut(s: Surface, level: Level, x: number, y: number): void {
  const wall = wallBy(level, x, y);
  const away = Math.abs(wall - x);
  if (away > 3) strand(s, 'The town/Awning/Pole', x, y, wall, y + Math.min(away, 46));
}

export function paintCrate(s: Surface, p: Plat): void {
  const { x, y, w, h } = p;
  const [id, cw, ch]: [SpriteId, number, number] = w < 26 ? ['The town/Crate/Small', 24, 20] : ['The town/Crate/Large', 28, 24];
  stretch(s, id, x + w / 2, y + h, w - cw, h - ch);
}

/** A shop sign doing an extra job. */
export function paintSign(s: Surface, level: Level, p: Plat): void {
  paintBracket(s, level, p);
  const wares: SpriteId[] = ['The town/Shop sign/Worms', 'The town/Shop sign/Loaves', 'The town/Shop sign/Hats'];
  stretch(s, wares[p.seed % 3]!, p.x + p.w / 2, p.y + 19, p.w - 24, 0);
}

/** Trestle and goods under the big awning on the square. */
export function paintStall(s: Surface, awning: Plat, ground: number): void {
  const cx = awning.x + awning.w / 2;
  stand(s, 'The town/Seed stall/Table', cx, ground);
  for (const d of [-15, 0, 15]) stand(s, 'The town/Seeds/Sack', cx + d, ground - 12);
}

export function paintPulley(s: Surface, p: Plat): void {
  if (p.path?.kind === 'lift') stand(s, 'The town/Bucket/Pulley', p.x + p.w / 2, p.y - p.path.rise - 41);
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
  for (const p of of('sign')) paintSign(s, level, p);
  for (const p of of('bucket')) paintPulley(s, p);
  if (backdrop) paintBoardwalk(s, front, sec, margin, field);
  // The lowest awning on the square shades a stall.
  for (const p of of('awning')) {
    if (sec.floor - p.y < 70 && p.w > 50) paintStall(s, p, sec.floor);
    else for (const x of [p.x + 2, p.x + p.w - 2]) paintStrut(s, level, x, p.y + 8);
  }
  for (const p of of('crate')) paintCrate(s, p);
  for (const p of of('roof')) ledge(s, 'The town/Roof ridge/For standing on', p.x, p.y, p.w);
  for (const p of of('bridge')) ledge(s, nearest(p.w, ['The town/Bridge/Short', 'The town/Bridge/Medium', 'The town/Bridge/Long']), p.x, p.y, p.w);
  for (const p of of('balcony')) ledge(s, nearest(p.w, ['The town/Balcony/Small', 'The town/Balcony/Large']), p.x, p.y, p.w, p.side === 'r');
  for (const p of of('sill')) paintSill(s, front, p);
  for (const p of of('peg')) ledge(s, 'The town/Peg/For standing on', p.x, p.y, p.w, p.side === 'r');
}
