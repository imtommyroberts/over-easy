import { Rng } from '../../engine/math.ts';
import { DIM, FAR, FILL, GLOW, LINE, YOLK } from '../../engine/palette.ts';
import { inked, Surface } from '../../engine/surface.ts';
import type { Level, Plat, Section } from '../level/types.ts';
import { paintStorm } from './hazards.ts';
import { cloudShape, dither, foliage, wander } from './kit.ts';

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
    const n = Math.round(w / 15);
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1);
      near.disc(x + u * w, y + h * 0.5 - Math.sin(u * Math.PI) * h * 0.3, h * (0.22 + Math.sin(u * Math.PI) * 0.26) + 2, FAR);
    }
    near.rect(x, y + h * 0.5, w, h * 0.3, FAR);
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
  const rng = new Rng(97);
  const top = sec.top - 330;
  const h = sec.floor - top;
  for (const right of [false, true]) {
    const x0 = right ? field : -margin;
    inked(s, x0, top, margin, h, (m) => {
      let y = top - 10;
      while (y < sec.floor + 20) {
        const r = rng.int(12, 25);
        const reach = rng.int(0, 9);
        const cx = right ? field + 3 + reach + r : -3 - reach - r;
        m.disc(cx, y, r, 0);
        if (right) m.rect(cx, y - r, margin, r * 2, 0);
        else m.rect(-margin, y - r, cx + margin, r * 2, 0);
        y += r * rng.range(0.9, 1.35);
      }
    }, FILL, LINE);
    for (let y = top + 20; y < sec.floor - 20; y += rng.int(18, 44)) {
      const cx = right ? field + rng.int(26, 60) : -rng.int(26, 60);
      const r = rng.int(6, 13);
      for (let a = 0.2; a < 1.5; a += 0.06) s.set(cx + (right ? -1 : 1) * Math.cos(a) * r, y - Math.sin(a) * r, DIM);
    }
  }
}

/** The top of the weather: floor of the last section, ceiling of the town. */
export function paintCloudDeck(s: Surface, front: Surface, sec: Section, margin: number, field: number): void {
  const rng = new Rng(101);
  const y = sec.floor;
  const w = field + margin * 2;
  // The tip of the bell tower's weathervane. The rooster on it is real.
  const vx = field / 2;
  s.rect(vx - 1, y - 24, 2, 26, LINE);
  s.rect(vx - 5, y - 24, 10, 2, LINE);
  s.rect(vx - 13, y - 14, 26, 1, LINE);
  s.poly([vx + 17, y - 14, vx + 11, y - 17, vx + 11, y - 10], LINE);
  s.rect(vx - 15, y - 17, 3, 7, LINE);
  s.disc(vx, y - 13.5, 3, LINE);
  s.disc(vx, y - 13.5, 2, YOLK);
  inked(s, -margin, y - 6, w, 52, (m) => {
    m.rect(-margin, y, w, 22, 0);
    for (let x = -margin; x < field + margin; x += rng.int(9, 15)) m.disc(x, y + 5, rng.range(6, 8.5), 0);
    for (let x = -margin; x < field + margin; x += rng.int(14, 26)) m.disc(x, y + 22, rng.range(9, 19), 0);
  }, FILL, LINE, (t) => {
    for (let x = -margin; x < field + margin; x += rng.int(20, 46)) {
      const r = rng.int(5, 9);
      const cy = y + rng.int(14, 26);
      for (let a = 0.4; a < 2.7; a += 0.07) t.set(x + Math.cos(a) * r, cy - Math.sin(a) * r, DIM);
    }
  });
  fluff(front, rng, -margin, y, w);
}

/** A few puffs in front of whoever is standing here, so they sink in a little. */
function fluff(front: Surface, rng: Rng, x: number, y: number, w: number): void {
  for (let i = rng.int(4, 9); i < w - 5; i += rng.int(10, 21)) {
    const r = rng.range(3.4, 5.4);
    const n = Math.floor(r);
    for (let d = -n; d <= n; d++) {
      const top = Math.round(y + r - 2.4 - Math.sqrt(r * r - d * d));
      if (Math.abs(d) < n) front.rect(x + i + d, top + 1, 1, Math.max(1, y + 3 - top), FILL);
      front.set(x + i + d, top, LINE);
      if (Math.abs(d) === n) front.set(x + i + d, top + 1, LINE);
    }
  }
}

export function paintCloud(s: Surface, front: Surface, p: Plat): void {
  const rng = new Rng(p.id * 71 + 3);
  const { x, y, w } = p;
  inked(s, x - 3, y - 5, w + 6, 26, (m) => cloudShape(m, rng, x, y, w), FILL, LINE, (t) => {
    for (let i = 8; i < w - 8; i += rng.int(9, 15)) t.rect(x + i, y + rng.int(8, 11), rng.int(3, 6), 1, DIM);
  });
  fluff(front, rng, x + 2, y, w - 2);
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
  for (let i = 0; i < 15; i++) s.disc(TREE_X - 74 + i * 11, y0 + 4 - Math.sin((i / 14) * Math.PI) * 9, 9 + Math.sin((i / 14) * Math.PI) * 7, FAR);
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
  for (let i = 0; i < 15; i++) if (i % 2) s.disc(TREE_X - 74 + i * 11, y0 + 12, 8, FAR);
}

export function paintBough(s: Surface, p: Plat): void {
  const rng = new Rng(p.id * 37);
  const { x, y, w } = p;
  const rooted = p.side === 'r' ? 1 : -1;
  inked(s, x, y, w, 12, (m) => {
    for (let i = 0; i < w; i++) {
      const u = rooted < 0 ? i / w : 1 - i / w;
      m.rect(x + i, y, 1, Math.max(3, 4 + (1 - u) * 3 + Math.max(0, 0.2 - u) * 14), 0);
    }
  }, FILL, LINE);
  s.rect(x, y + 1, w, 1, LINE);
  for (let i = 6; i < w - 4; i += rng.int(7, 12)) s.rect(x + i, y + 3, 2, 1, LINE);
  const tip = rooted < 0 ? x + w : x;
  for (let k = 0; k < 2; k++) {
    const lx = tip + rooted * rng.int(1, 9);
    s.line(lx, y + 4, lx - rooted * 2, y + 9 + k * 3, LINE);
    foliage(s, rng, lx - rooted * 2, y + 11 + k * 3, 4, 4, [LINE, YOLK]);
  }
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
  const bowl = (m: Surface): void => {
    for (let j = 0; j < 17; j++) {
      const half = (w / 2 + 4) * Math.sqrt(1 - (j / 18) ** 2.2);
      m.rect(cx - half, y - 2 + j, half * 2, 1, 0);
    }
  };
  const weave = (t: Surface): void => {
    for (let i = 0; i < 70; i++) {
      const tx = cx + rng.range(-w / 2 - 2, w / 2 + 2);
      const ty = y - 1 + rng.range(0, 15);
      t.line(tx, ty, tx + rng.int(5, 11) * rng.pick([-1, 1]), ty + rng.int(-3, 3), rng.chance(0.75) ? LINE : DIM);
    }
  };
  // Back rim, then the front of the bowl in the front layer: the egg sits inside.
  s.ellipse(cx, y - 2, w / 2 + 4, 4, LINE);
  s.ellipse(cx, y - 2, w / 2 + 2, 2.5, DIM);
  inked(front, x - 6, y - 2, w + 12, 18, bowl, FILL, LINE, weave);
  for (let i = 0; i < 16; i++) {
    const tx = cx + rng.range(-w / 2 - 3, w / 2 + 3);
    front.line(tx, y - 1, tx + rng.int(-6, 6), y - 1 - rng.int(1, 3), LINE);
  }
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
