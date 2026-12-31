import { Rng } from '../../engine/math.ts';
import { DIM, FAR, FILL, GLOW, LINE, YOLK } from '../../engine/palette.ts';
import { inked, Surface } from '../../engine/surface.ts';
import { art, ledge, nearest, stand } from '../art/art.ts';
import type { Level, Plat, Section } from '../level/types.ts';
import { paintStorm } from './hazards.ts';
import { dither, foliage, wander } from './kit.ts';

/** Sun, streaks and soft clouds, for the slow layers. */
export function paintFarSky(far: Surface, near: Surface, f1: number, n1: number): void {
  const rng = new Rng(90);
  const sx = 408;
  const sy = 86;
  for (let y = 0; y < f1; y++) {
    for (let x = 0; x < far.w; x++) {
      const d = Math.hypot(x - sx, y - sy);
      if (d < 34) far.set(x, y, GLOW);
      else if (d < 40) continue;
      else if (d < 62 && dither(x, y, (62 - d) / 34)) far.set(x, y, FAR);
    }
  }
  for (let y = 24; y < f1 - 20; y += rng.int(16, 34)) {
    const x = rng.int(-40, far.w - 60);
    const w = rng.int(60, 190);
    far.slab(x, y, w, 3, FAR, 1);
    far.slab(x + rng.int(10, 40), y + 4, w * 0.6, 2, FAR, 1);
  }
  // The town's night sky meets the morning in a dithered seam.
  for (let y = 40; y < n1 - 20; y += rng.int(44, 78)) {
    const x = rng.int(-50, near.w - 30);
    const w = rng.int(70, 150);
    const h = rng.int(18, 34);
    stand(near, w < 90 ? 'The sky/Distant cloud/Small' : w < 125 ? 'The sky/Distant cloud/Medium' : 'The sky/Distant cloud/Large', x + w / 2, y + h * 0.8);
  }
  // Someone else's commute.
  for (let i = 0; i < 9; i++) {
    const bx = rng.int(40, near.w - 60);
    const by = rng.int(60, n1 - 60);
    for (let k = 0; k < rng.int(3, 6); k++) {
      const x = bx + k * 9;
      const y = by + Math.abs(k - 2) * 5;
      near.line(x - 3, y - 2, x, y, DIM);
      near.line(x, y, x + 3, y - 2, DIM);
    }
  }
}

/** Banks of cloud closing off either side of the open sky. */
export function paintCloudBanks(s: Surface, sec: Section, margin: number, field: number): void {
  const id = 'The sky/Cloud bank/Repeats upwards';
  const a = art(id);
  const top = sec.top - 330;
  const deep = 40 + Math.floor(a.w / 2);
  s.rect(field + deep, top, margin - deep, sec.floor - top, FILL);
  s.rect(-margin, top, margin - deep, sec.floor - top, FILL);
  for (let y = sec.floor; y > top; y -= a.h) {
    stand(s, id, field + 40, y);
    stand(s, id, -40, y, { flip: true });
  }
}

/** How deep feet go into a cloud. Any more and the legs disappear. */
const SINK = 1;

/** The top of the weather: floor of the last section, ceiling of the town. */
export function paintCloudDeck(s: Surface, front: Surface, sec: Section, margin: number, field: number): void {
  const y = sec.floor;
  // The tip of the bell tower's weathervane. The rooster on it is real.
  const vx = field / 2;
  stand(s, 'The sky/Weathervane/Under the rooster', vx + 0.5, y + 2);
  const id = 'The sky/Cloud floor/Repeats sideways';
  const a = art(id);
  const lip = new Surface(a.w, SINK);
  lip.blit(a, 0, SINK + 44 - a.h);
  for (let x = -margin; x < field + margin; x += a.w) {
    s.blit(a, x, y + 44 - a.h);
    // Whoever is standing here sinks in a little.
    front.blit(lip, x, y - lip.h);
  }
}

export function paintCloud(s: Surface, front: Surface, p: Plat): void {
  ledge(s, nearest(p.w, ['The sky/Cloud/Small', 'The sky/Cloud/Medium', 'The sky/Cloud/Large']), p.x, p.y, p.w, false, front, SINK);
}

const TREE_X = 160;

/** A birch that grew until it ran out of weather. */
export function paintLastTree(s: Surface, sec: Section): void {
  const rng = new Rng(113);
  const y1 = sec.top + 14;
  const y0 = sec.floor - 1566;
  const h = y0 - y1;
  const l = wander(rng, h, 1.6, 40);
  // Its feet are lost in a big soft cloud.
  stand(s, 'The sky/Big cloud/Under the birch', TREE_X + 3, y0 + 20);
  inked(s, TREE_X - 12, y1, 24, h, (m) => {
    for (let i = 0; i < h; i++) {
      const half = 3 + (i / h) * 3.5;
      m.rect(TREE_X - half + l[i]!, y1 + i, half * 2, 1, 0);
    }
  }, FILL, LINE);
  for (let y = y1 + 8; y < y0 - 4; y += rng.int(5, 15)) {
    const o = l[y - y1]!;
    const side = rng.chance(0.5);
    const len = rng.int(2, 5);
    s.rect(TREE_X + o + (side ? -3 : 3 - len), y, len, rng.chance(0.3) ? 2 : 1, LINE);
  }
  const cloud = art('The sky/Big cloud/Under the birch');
  const low = new Surface(cloud.w, 16);
  low.blit(cloud, 0, 16 - cloud.h);
  s.blit(low, TREE_X + 3 - cloud.w / 2, y0 + 4);
}

export function paintBough(s: Surface, p: Plat): void {
  ledge(s, nearest(p.w, ['The sky/Branch/Short', 'The sky/Branch/Long']), p.x, p.y, p.w, p.side === 'r');
}

export function paintNest(s: Surface, front: Surface, p: Plat): void {
  const rng = new Rng(127);
  const { x, y, w } = p;
  const cx = x + w / 2;
  // Forked branches holding it up.
  for (const d of [-1, 1]) {
    s.line(cx, y + 26, cx + d * 22, y + 9, LINE, 3);
    s.line(cx + d * 22, y + 9, cx + d * 40, y - 12, LINE, 2);
    foliage(s, rng, cx + d * 40, y - 14, 9, 12, [LINE, YOLK]);
  }
  // Back rim, then the front of the bowl in the front layer: the egg sits inside.
  s.ellipse(cx, y - 2, w / 2 + 4, 4, LINE);
  s.ellipse(cx, y - 2, w / 2 + 2, 2.5, DIM);
  stand(front, 'The sky/Nest/Home', cx, y + 15);
}

export function paintThinAir(s: Surface, front: Surface, level: Level, sec: Section, margin: number, field: number): void {
  const all = level.plats.filter((p) => p.section === 2);
  paintCloudBanks(s, sec, margin, field);
  paintLastTree(s, sec);
  paintCloudDeck(s, front, sec, margin, field);
  for (const p of all) {
    if (p.look === 'cloud') paintCloud(s, front, p);
    else if (p.look === 'storm') paintStorm(s, p);
    else if (p.look === 'bough') paintBough(s, p);
    else if (p.look === 'nest') paintNest(s, front, p);
  }
}
