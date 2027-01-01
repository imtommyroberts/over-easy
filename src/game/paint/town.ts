import { Rng } from '../../engine/math.ts';
import type { Surface } from '../../engine/surface.ts';
import { art, column, fill, heightened, ledge, lengthened, nearest, row, SPANS, stand, strand, stretch } from '../art/art.ts';
import type { RepeatId, SpriteId } from '../art/art.ts';
import { idle } from '../art/motion.ts';
import type { Level, Plat, Section } from '../level/types.ts';
import { looksOf } from './kit.ts';

/** Head and shoulders of somebody at home, for windows and holes. */
function resident(s: Surface, x: number, y: number, dir: number): void {
  stand(s, 'The town/Neighbour/At a window', x + dir * 0.5, y + 6, { flip: dir < 0 });
}

/** Stars, the moon, and a few lit windows a long way off. */
export function paintFarTown(far: Surface, near: Surface, f0: number, f1: number, n0: number, n1: number): void {
  const rng = new Rng(12);
  for (let i = 0; i < 70; i++) {
    const kind = rng.chance(0.15) ? 'Twinkling' : 'Faint';
    stand(far, `The town/Star/${kind}`, rng.int(0, far.w) + 0.5, rng.int(f0 + 140, f1));
  }
  stand(far, 'The town/Moon/Full', 362, Math.round(f0 + (f1 - f0) * 0.46) + 34);
  // Fewer of them the higher you look, until there is only sky.
  const n = 16;
  for (let i = 0; i < n; i++) stand(near, 'The town/Distant house/Broken lines', Math.round(((i * 0.618034) % 1) * near.w), Math.round(n0 + (n1 - n0) * (0.1 + 0.9 * (i / n) ** 0.7)));
}

export function paintTownEdges(s: Surface, sec: Section, margin: number, field: number): void {
  const rng = new Rng(52);
  for (const right of [false, true]) {
    const x0 = right ? field : -margin;
    fill(s, 'The town/Wall/Plain', x0, sec.top, margin, sec.floor - sec.top);
    for (let k = 0; k < 3; k++) for (let y = sec.floor - 30; y > sec.top + 30; y -= rng.int(60, 130)) {
      const d = 16 + k * 44 + rng.int(0, 8);
      const x = right ? field + d : -d;
      stand(s, 'The town/Window/Lit', x, y);
      if (rng.chance(0.4)) resident(s, x, y - 7, right ? -1 : 1);
    }
    column(s, 'The town/Wall/Corner', right ? field + 1 : -1, sec.top, sec.floor);
  }
}

export function paintBoardwalk(s: Surface, sec: Section, margin: number, field: number): void {
  const y = sec.floor;
  row(s, 'The town/Boardwalk/Repeats sideways', -margin, field + margin, y + 18);
  // Name board, strung over the square.
  stand(s, 'The town/Name board/Upper Perching', 136.5, y - 93);
}

/** Houses further up the hill. Each one's ridge is a platform; the rest is only backdrop. */
export function paintHillHouse(s: Surface, p: Plat): void {
  const { x, y, w } = p;
  ledge(s, 'The town/Hill house/Walls', x, y + 16, w);
  ledge(s, 'The town/Hill house/Roof', x, y + 3, w);
  const at = looksOf(p, 131).pick([-8, 8]);
  stand(s, 'The town/Hill window/Lit', x + w / 2 + at, y + 40);
}

/** How far the roof of a birdhouse comes down, and how much wall there is to a hole. */
const ROOF = 24;
const STOREY = 56;
/** The middle of the bottom of each hole in a birdhouse: one for a small house, more for a tall one. */
function holesOf(p: Plat): { x: number; y: number }[] {
  const wall = p.h - ROOF;
  const n = Math.max(1, Math.round(wall / STOREY));
  return Array.from({ length: n }, (_, i) => ({ x: p.x + p.w / 2, y: Math.round(p.y + ROOF + (wall * (i + 0.5)) / n) + 14 }));
}

/** A birdhouse on a pole, solid enough to kick off. */
export function paintHouse(s: Surface, p: Plat): void {
  const { x, y, w, h } = p;
  const id = looksOf(p, 17).pick(['The town/Birdhouse/Boards', 'The town/Birdhouse/Planks'] as const);
  const wide = lengthened(art(id), w - SPANS[id][0]);
  // The wall goes up behind the roof, so that nothing shows between them.
  s.blit(heightened(wide, h - ROOF + 2 - wide.h), x + w / 2 - wide.w / 2, y + ROOF - 2);
  ledge(s, 'The town/Birdhouse/Underside', x, y + h - 2, w);
  for (const hole of holesOf(p)) stand(s, 'The town/Birdhouse/Front door', hole.x, hole.y);
  ledge(s, 'The town/Birdhouse/Roof', x, y, w);
}

/** Whoever lives there, looking out. Every so often they feel watched, and duck. */
export function drawNeighbours(s: Surface, p: Plat, t: number): void {
  holesOf(p).forEach((hole, i) => {
    // Neighbours are never at the same point, so they do not all duck together.
    stand(s, `The town/Birdhouse neighbour/${idle(t, p.seed * 5 + i * 7)}`, hole.x, hole.y, { flip: (p.seed + i) % 2 > 0 });
  });
}

export function paintSill(s: Surface, p: Plat): void {
  ledge(s, 'The town/Sill/For standing on', p.x, p.y, p.w, p.side === 'r');
}

export function paintLamp(s: Surface, p: Plat, foot: number): void {
  const cx = p.x + p.w / 2;
  column(s, 'The town/Lamp/Post', cx, p.y + 14, foot);
  stand(s, 'The town/Lamp/Foot', cx, foot);
  stand(s, 'The town/Lamp/Lantern', cx, p.y + 14);
}

export function paintCrate(s: Surface, p: Plat): void {
  const { x, y, w, h } = p;
  const [id, cw, ch]: [SpriteId, number, number] = w < 26 ? ['The town/Crate/Small', 24, 20] : ['The town/Crate/Large', 28, 24];
  stretch(s, id, x + w / 2, y + h, w - cw, h - ch);
}

/** Trestle and goods under the big awning on the square. */
export function paintStall(s: Surface, awning: Plat, ground: number): void {
  const cx = awning.x + awning.w / 2;
  stand(s, 'The town/Seed stall/Table', cx, ground);
  for (const d of [-15, 0, 15]) stand(s, 'The town/Seeds/Sack', cx + d, ground - 12);
}

/** A shop sign doing an extra job. `post` is where its pole stands, or null to hang it off the wall. */
export function paintSign(s: Surface, p: Plat, post: number | null, field: number): void {
  const { x, y, w } = p;
  const cx = x + w / 2;
  if (post !== null) column(s, 'The town/Shop sign/Pole', cx, y + 18, post);
  else ledge(s, 'The town/Shop sign/Bracket', x + w, y, field - x - w);
  const wares: SpriteId[] = ['The town/Shop sign/Worms', 'The town/Shop sign/Loaves', 'The town/Shop sign/Hats'];
  stretch(s, wares[p.seed % 3]!, cx, y + 19, w - 24, 0);
}

/** Where the town clock hangs: inside the clock tower, if there is one. */
export function clockFace(level: Level): { x: number; y: number } | null {
  const t = insideTower(level.plats);
  return t && { x: t.clockX, y: t.clockY };
}

/** The space between the walls of the tower, however many pieces they are in. Null if there is not a wall on each side. */
function insideTower(plats: readonly Plat[]): { left: number; right: number; top: number; bottom: number; clockX: number; clockY: number } | null {
  const walls = plats.filter((p) => p.look === 'tower');
  const l = walls.filter((p) => p.side === 'l');
  const r = walls.filter((p) => p.side === 'r');
  if (!l.length || !r.length) return null;
  const left = Math.max(...l.map((p) => p.x + p.w));
  const right = Math.min(...r.map((p) => p.x));
  const top = Math.min(...walls.map((p) => p.y));
  const bottom = Math.max(...walls.map((p) => p.y + p.h));
  // The great wheel goes round the clock.
  const hub = plats.find((p) => p.path?.kind === 'round' && p.x > left && p.x < right && p.y > top && p.y < bottom);
  return { left, right, top, bottom, clockX: hub ? hub.x + hub.w / 2 : (left + right) / 2, clockY: hub ? hub.y + 2 : top + Math.round((bottom - top) * 0.554) };
}

/** The clock tower: two brick walls with the works of a clock in between. */
export function paintTower(s: Surface, plats: readonly Plat[], sec: Section): void {
  const inside = insideTower(plats);
  if (inside) {
    const { left, right, top, bottom, clockX, clockY } = inside;
    const cx = (left + right) / 2;
    // Spire first: it is behind everything, and its tip is the weathervane at the next checkpoint.
    const eave = top - 34;
    if (eave > sec.top) stand(s, 'The town/Clock tower/Spire', cx + 1, eave);
    stand(s, 'The town/Clock tower/Open top', cx, top);
    fill(s, 'The town/Clock tower/Back wall', left, top, right - left, bottom - top);
    stand(s, 'The town/Clock/Face', clockX, clockY + 37);
  }
  for (const p of plats) if (p.look === 'tower') {
    fill(s, 'The town/Clock tower/Side wall', p.x, p.y, p.w, p.h);
    stand(s, 'The town/Clock tower/Side wall foot', p.x + p.w / 2, p.y + p.h);
    stand(s, 'The town/Clock tower/Side wall cap', p.x + p.w / 2, p.y + 4);
  }
}

/** Post the washing line or wire is tied to. */
export function paintLinePosts(s: Surface, p: Plat, wire: boolean): void {
  for (const x of [p.x, p.x + p.w - 1]) stand(s, wire ? 'The town/Wire/Post' : 'The town/Washing line/Post', x + 1, p.y + (wire ? 32 : 25));
}

export function paintPulley(s: Surface, p: Plat): void {
  if (p.path?.kind === 'lift') stand(s, 'The town/Bucket/Pulley', p.x + p.w / 2, p.y - p.path.rise - 41);
}

/** Everything in the town that stands still, back to front. */
export function paintTown(s: Surface, level: Level, sec: Section, margin: number, field: number, backdrop = true): void {
  const all = level.plats.filter((p) => level.sections[p.section] === sec);
  const of = (look: string): Plat[] => all.filter((p) => p.look === look);
  /** The next thing down from here, for poles to stand on. */
  const footing = (x: number, y: number): number => {
    let best = sec.floor;
    for (const p of all) if (!p.path && p.kind === 'still' && p.look !== 'edge' && p.look !== 'floor' && x > p.x + 2 && x < p.x + p.w - 2 && p.y > y + 24 && p.y < best) best = p.y;
    return best;
  };
  for (const p of of('roof').sort((a, b) => a.y - b.y)) paintHillHouse(s, p);
  if (backdrop) paintTownEdges(s, sec, margin, field);
  paintTower(s, all, sec);
  // Every pole before any house, because some of the houses share one.
  for (const p of of('house')) column(s, 'The town/Birdhouse/Post', p.x + p.w / 2, p.y + p.h, sec.floor);
  for (const p of of('house')) paintHouse(s, p);
  for (const p of of('washing')) paintLinePosts(s, p, false);
  for (const p of of('wire')) paintLinePosts(s, p, true);
  for (const p of of('lamp')) paintLamp(s, p, footing(p.x + p.w / 2, p.y));
  for (const p of of('sign')) paintSign(s, p, p.x + p.w > 280 ? null : footing(p.x + p.w / 2, p.y), field);
  for (const p of of('bucket')) paintPulley(s, p);
  if (backdrop) paintBoardwalk(s, sec, margin, field);
  // The lowest awning on the square shades a stall. The others are held up by poles.
  const pole: RepeatId = 'The town/Awning/Pole';
  for (const p of of('awning')) {
    if (sec.floor - p.y < 70 && p.w > 50) paintStall(s, p, sec.floor);
    else {
      // They lean against whichever wall is nearer.
      const right = p.x + p.w / 2 > field / 2;
      const inwards = (d: number): number => (right ? p.x + p.w - 1 - d : p.x + d);
      strand(s, pole, inwards(2), p.y + 8, inwards(-10), p.y + 20);
      strand(s, pole, inwards(p.w - 3), p.y + 8, inwards(-11), p.y + 34);
    }
  }
  for (const p of of('crate')) paintCrate(s, p);
  for (const p of of('roof')) ledge(s, 'The town/Roof ridge/For standing on', p.x, p.y, p.w);
  for (const p of of('bridge')) ledge(s, nearest(p.w, ['The town/Bridge/Short', 'The town/Bridge/Medium', 'The town/Bridge/Long']), p.x, p.y, p.w);
  for (const p of of('balcony')) ledge(s, nearest(p.w, ['The town/Balcony/Small', 'The town/Balcony/Large']), p.x, p.y, p.w, p.side === 'r');
  for (const p of of('sill')) paintSill(s, p);
  for (const p of of('peg')) ledge(s, 'The town/Peg/For standing on', p.x, p.y, p.w, p.side === 'r');
  for (const p of of('beam')) ledge(s, nearest(p.w, ['The town/Beam/Short', 'The town/Beam/Long']), p.x, p.y, p.w, p.side === 'r');
}
