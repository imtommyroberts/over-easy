import type { Rng } from '../../engine/math.ts';
import { DIM, FILL, LINE } from '../../engine/palette.ts';
import { CLEAR, inked, Surface } from '../../engine/surface.ts';

/** Shared brushes for the scenery. */

/** A gently wandering value: the reason nothing organic has a ruler-straight edge. */
export function wander(rng: Rng, n: number, amp: number, step = 6): number[] {
  const knots = Array.from({ length: Math.ceil(n / step) + 2 }, () => rng.range(-amp, amp));
  return Array.from({ length: n }, (_, i) => {
    const k = i / step;
    const j = Math.floor(k);
    const f = k - j;
    const u = f * f * (3 - 2 * f);
    return knots[j]! * (1 - u) + knots[j + 1]! * u;
  });
}

/** One small leaf, pointing any of eight ways. */
export function leaf(s: Surface, x: number, y: number, dir: number, c: number): void {
  const [dx, dy] = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]][((dir % 8) + 8) % 8]!;
  s.set(x, y, c);
  s.set(x + dx!, y + dy!, c);
  s.set(x + dx! * 2, y + dy! * 2, c);
  s.set(x + dx! + (dy ? 1 : 0), y + dy! + (dx ? 1 : 0), c);
}

/** A loose handful of leaves around a point. */
export function foliage(s: Surface, rng: Rng, x: number, y: number, r: number, n: number, colours: readonly number[]): void {
  for (let i = 0; i < n; i++) {
    const a = rng.range(0, 6.283);
    const d = r * Math.sqrt(rng.next());
    leaf(s, Math.round(x + Math.cos(a) * d), Math.round(y + Math.sin(a) * d * 0.7), rng.int(0, 7), rng.pick(colours));
  }
}

/** Broken lines along the grain. */
export function grain(s: Surface, rng: Rng, x: number, y: number, w: number, h: number, c: number, density = 0.5, vertical = true): void {
  const across = vertical ? w : h;
  const along = vertical ? h : w;
  for (let i = 2; i < across - 1; i += rng.int(3, 6)) {
    let j = rng.int(0, 14);
    while (j < along) {
      const len = rng.int(4, 18);
      if (rng.chance(density)) {
        if (vertical) s.rect(x + i, y + j, 1, Math.min(len, along - j), c);
        else s.rect(x + j, y + i, Math.min(len, along - j), 1, c);
      }
      j += len + rng.int(3, 14);
    }
  }
}

/** Only touch pixels that are already painted `on`. Lets textures stay inside a silhouette. */
export function within(s: Surface, on: number, draw: (t: Surface) => void, x: number, y: number, w: number, h: number): void {
  const t = new Surface(w, h).at(-x, -y);
  draw(t);
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const c = t.data[j * t.w + i]!;
      if (c !== CLEAR && s.get(x + i, y + j) === on) s.set(x + i, y + j, c);
    }
  }
}

/** Plank or beam: solid slab, bright walkable top, a little end grain. */
export function plank(s: Surface, x: number, y: number, w: number, h: number, seams = 0): void {
  s.rect(x, y, w, h, FILL);
  s.frame(x, y, w, h, LINE);
  if (seams) for (let i = x + seams; i < x + w - 3; i += seams) s.rect(i, y + 2, 1, h - 3, DIM);
}

/** A bracket under a platform, reaching back to whatever holds it up. */
export function strut(s: Surface, x: number, y: number, dx: number, dy: number, c: number = LINE): void {
  s.line(x, y, x + dx, y + dy, c);
}

/** Billowing outline used for clouds and bushes. Bumps along the top, flatter underneath. */
export function billow(m: Surface, rng: Rng, x: number, y: number, w: number, h: number, c: number): void {
  const n = Math.max(3, Math.round(w / 11));
  m.rect(x + 3, y + h * 0.35, w - 6, h * 0.5, c);
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n;
    const arch = Math.sin(u * Math.PI);
    const r = (h * 0.34 + arch * h * 0.2) * rng.range(0.85, 1.15);
    m.disc(x + u * w, y + h * 0.5 - arch * h * 0.1, Math.max(3, r), c);
  }
  for (let i = 0; i < n - 1; i++) m.ellipse(x + ((i + 1) / n) * w, y + h * 0.78, w / n * 0.7, h * 0.22, c);
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** Ordered dither: true where a surface that is `amount` (0-1) present should show at this pixel. */
export const dither = (x: number, y: number, amount: number): boolean =>
  (BAYER[(((y % 4) + 4) % 4) * 4 + (((x % 4) + 4) % 4)]! + 0.5) / 16 < amount;

/** Row of shallow bumps with a flat average: the walkable top of a cloud. */
export function cloudShape(m: Surface, rng: Rng, x: number, y: number, w: number, deep = 9): void {
  m.rect(x + 3, y, w - 6, deep - 2, 0);
  const n = Math.max(2, Math.round(w / 10));
  for (let i = 0; i < n; i++) {
    const cx = x + 5 + (i / (n - 1)) * (w - 10);
    m.disc(cx, y + 3.5, rng.range(5, 6.4), 0);
    const mid = 1 - Math.abs(i / (n - 1) - 0.5) * 1.5;
    m.disc(cx + rng.range(-2, 2), y + deep - 4 + mid * 3, rng.range(4.5, 6) + mid * 1.5, 0);
  }
}

export { inked };
