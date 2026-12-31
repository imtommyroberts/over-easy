import { sprite } from '../../engine/sprite.ts';
import { CLEAR, Surface } from '../../engine/surface.ts';
import type { BlitOptions } from '../../engine/surface.ts';
import { SPRITES } from './sprites.ts';

export type SpriteId = keyof typeof SPRITES;

const made = new Map<SpriteId, Surface>();

/** A sprite from the list. Shared, so copy it before drawing on it. */
export function art(id: SpriteId): Surface {
  let s = made.get(id);
  if (!s) made.set(id, (s = sprite(SPRITES[id])));
  return s;
}

/** Swap a sprite for another picture until the page closes. The editor previews with this. */
export function repaint(id: SpriteId, s: Surface): void {
  made.set(id, s);
}

/** Draw a sprite with the middle of its bottom edge at (x, y). */
export function stand(s: Surface, id: SpriteId, x: number, y: number, opt?: BlitOptions): void {
  const a = art(id);
  s.blit(a, x - a.w / 2, y - a.h, opt);
}

/** The same, with `wider` and `taller` pixels added to its size: for things that squash. */
export function stretch(s: Surface, id: SpriteId, x: number, y: number, wider: number, taller: number): void {
  const a = art(id);
  const w = Math.max(1, Math.round(a.w + wider));
  const h = Math.max(1, Math.round(a.h + taller));
  const left = Math.round(x - w / 2);
  const top = Math.round(y - h);
  for (let j = 0; j < h; j++) {
    const row = Math.floor(((j + 0.5) / h) * a.h) * a.w;
    for (let i = 0; i < w; i++) {
      const c = a.data[row + Math.floor(((i + 0.5) / w) * a.w)]!;
      if (c !== CLEAR) s.set(left + i, top + j, c);
    }
  }
}

/** The same, with each row or column nudged: for things that sway or sag. */
export function bend(s: Surface, id: SpriteId, x: number, y: number, shift: (u: number, v: number) => { x: number; y: number }): void {
  const a = art(id);
  const left = Math.round(x - a.w / 2);
  const top = Math.round(y - a.h);
  for (let j = 0; j < a.h; j++) for (let i = 0; i < a.w; i++) {
    const c = a.data[j * a.w + i]!;
    if (c === CLEAR) continue;
    const by = shift((i + 0.5) / a.w, (j + 0.5) / a.h);
    s.set(left + i + Math.round(by.x), top + j + Math.round(by.y), c);
  }
}

/**
 * Ledges drawn as sprites: the platform width each was drawn for, and how many rows of it hang below the
 * surface you stand on.
 */
export const LEDGES = {
  'The woods/Branch/Short': [40, 19],
  'The woods/Branch/Medium': [52, 19],
  'The woods/Branch/Long': [60, 17],
  'The woods/Young branch/Bending': [48, 9],
  'The woods/Twig/Crumbling': [36, 7],
  'The town/Roof tiles/Crumbling': [24, 7],
  'The town/Plank/Crumbling': [26, 5],
  'The sky/Branch/Short': [26, 18],
  'The sky/Branch/Long': [34, 18],
  'The sky/Cloud/Small': [24, 12],
  'The sky/Cloud/Medium': [34, 14],
  'The sky/Cloud/Large': [50, 14],
  'The sky/Storm cloud/Small': [36, 16],
  'The sky/Storm cloud/Large': [46, 17],
  'The sky/Thin cloud/Crumbling': [30, 13],
} as const satisfies Partial<Record<SpriteId, readonly [number, number]>>;
export type LedgeId = keyof typeof LEDGES;

const fits = new WeakMap<Surface, Map<number, Surface>>();

/** A copy `by` columns wider or narrower. It is cut near the middle, where the two sides match best. */
export function lengthened(a: Surface, by: number): Surface {
  if (!by || a.w + by < 4) return a;
  let kept = fits.get(a);
  if (!kept) fits.set(a, (kept = new Map()));
  let out = kept.get(by);
  if (out) return out;
  // Never more than a third at a time, so that both ends survive.
  const k = Math.min(Math.abs(by), Math.max(1, Math.floor(a.w / 3)));
  const unlike = (i: number, j: number): number => {
    let n = 0;
    for (let y = 0; y < a.h; y++) if (a.get(i, y) !== a.get(j, y)) n++;
    return n;
  };
  let cut = 1;
  let least = Infinity;
  for (let x = Math.max(1, Math.floor(a.w * 0.22)); x + k < a.w * 0.8; x++) {
    const cost = unlike(x, x + k) + unlike(x - 1, x + k - 1) + Math.abs(x + k / 2 - a.w / 2) * 0.05;
    if (cost < least) {
      least = cost;
      cut = x;
    }
  }
  out = new Surface(a.w + (by < 0 ? -k : k), a.h);
  // Narrower: leave out k columns. Wider: go back and draw k columns twice.
  const jump = by < 0 ? k : -k;
  const seam = by < 0 ? cut : cut + k;
  for (let y = 0; y < a.h; y++) for (let x = 0; x < out.w; x++) out.set(x, y, a.get(x < seam ? x : x + jump, y));
  out = lengthened(out, by - (by < 0 ? -k : k));
  kept.set(by, out);
  return out;
}

/** The ledge drawing nearest to `w` wide. */
export function nearest(w: number, ids: readonly LedgeId[]): LedgeId {
  return ids.reduce((a, b) => (Math.abs(LEDGES[b][0] - w) < Math.abs(LEDGES[a][0] - w) ? b : a));
}

/** Draw a ledge so that its surface is at `y`. The `sink` rows above that go in `front` too, to hide some of the feet. */
export function ledge(s: Surface, id: LedgeId, x: number, y: number, w: number, flip = false, front?: Surface, sink = 9): void {
  const [base, below] = LEDGES[id];
  const a = lengthened(art(id), w - base);
  const left = Math.round(x + w / 2 - a.w / 2);
  s.blit(a, left, y + below - a.h, { flip });
  const lip = Math.min(sink, a.h - below);
  if (!front || lip <= 0) return;
  const top = new Surface(a.w, lip);
  top.blit(a, 0, lip + below - a.h, { flip });
  front.blit(top, left, y - lip);
}
