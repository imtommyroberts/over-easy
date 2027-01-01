import { mod } from '../../engine/math.ts';
import { smooth, SMOOTH, sprite } from '../../engine/sprite.ts';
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
export function bend(s: Surface, id: SpriteId, x: number, y: number, shift: (u: number, v: number) => { x: number; y: number }, flip = false): void {
  const a = art(id);
  const left = Math.round(x - a.w / 2);
  const top = Math.round(y - a.h);
  for (let j = 0; j < a.h; j++) for (let i = 0; i < a.w; i++) {
    const c = a.data[j * a.w + (flip ? a.w - 1 - i : i)]!;
    if (c === CLEAR) continue;
    const by = shift((i + 0.5) / a.w, (j + 0.5) / a.h);
    s.set(left + i + Math.round(by.x), top + j + Math.round(by.y), c);
  }
}

/**
 * Ledges are drawn at one width and shortened or lengthened in the middle to suit each platform. Here is the
 * width each was drawn for, and how many rows of it hang below the surface you stand on.
 */
export const LEDGES = {
  'The woods/Branch/Short': [40, 19],
  'The woods/Branch/Medium': [52, 19],
  'The woods/Branch/Long': [60, 17],
  'The woods/Young branch/Bending': [48, 9],
  'The woods/Twig/Crumbling': [36, 7],
  'The woods/Bracket fungus/Small': [24, 19],
  'The woods/Bracket fungus/Large': [36, 19],
  'The town/Roof tiles/Crumbling': [24, 7],
  'The town/Roof ridge/For standing on': [28, 4],
  'The town/Peg/For standing on': [16, 4],
  'The town/Sill/For standing on': [24, 14],
  'The town/Balcony/Small': [34, 19],
  'The town/Balcony/Large': [44, 19],
  'The town/Bridge/Short': [38, 18],
  'The town/Bridge/Medium': [74, 18],
  'The town/Bridge/Long': [142, 18],
  'The town/Shutter/Open': [26, 14],
  'The town/Shutter/About to shut': [26, 14],
  'The sky/Branch/Short': [26, 18],
  'The sky/Branch/Long': [34, 18],
  'The sky/Cloud/Tiny': [14, 11],
  'The sky/Cloud/Small': [24, 12],
  'The sky/Cloud/Medium': [34, 14],
  'The sky/Cloud/Large': [50, 14],
  'The sky/Storm cloud/Small': [36, 16],
  'The sky/Storm cloud/Large': [46, 17],
  'The sky/Thin cloud/Crumbling': [30, 13],
} as const satisfies Partial<Record<SpriteId, readonly [number, number]>>;
export type LedgeId = keyof typeof LEDGES;

/** Other things that come in several widths, in the same form. Nobody stands on these. */
export const SPANS = {
  'The woods/Jay branch/Not for standing on': [97, 6],
  'The woods/Bramble/Small': [8, 0],
  'The woods/Bramble/Large': [13, 0],
  'The town/Hill house/Roof': [28, 13],
  'The town/Hill house/Boards': [28, 63],
  'The town/Hill house/Bricks': [28, 63],
  'The tree/Limb/Sawn top': [24, 12],
  'The tree/Limb/Bark': [24, 96],
  'The tree/Limb/Foot': [24, 0],
  'The town/Shutter/Where it will be': [26, 1],
  'The town/Shop sign/Bracket': [36, 15],
  'The sky/High cloud/Short': [90, 6],
  'The sky/High cloud/Long': [156, 6],
} as const satisfies Partial<Record<SpriteId, readonly [number, number]>>;
export type SpanId = keyof typeof SPANS;

/** Drawings that are repeated to fill a space, and which way. */
export const REPEATS = {
  'The tree/Limb/Arm': 'up',
  'The woods/Undergrowth/Repeats sideways': 'across', 'The woods/Undergrowth/Deep': 'both',
  'The woods/Distant tree/Slim': 'up', 'The woods/Distant tree/Stout': 'up', 'The woods/Distant tree/Leafy': 'up',
  'The woods/Thin tree/Repeats upwards': 'up', 'The woods/Great tree/Trunk': 'up',
  'The woods/Edge tree/Bark': 'up', 'The woods/Edge tree/Deep bark': 'both',
  'The woods/Forest floor/Repeats sideways': 'across', 'The woods/Grass/In front': 'across', 'The woods/Grass/Behind': 'across',
  'The woods/Flower/Stem': 'up',
  'The woods/Canopy/Repeats sideways': 'across', 'The woods/Nest/Rope': 'up',
  'The town/Distant house/Narrow': 'up', 'The town/Distant house/Medium': 'up', 'The town/Distant house/Wide': 'up',
  'The town/Wall/Boards': 'both', 'The town/Wall/Shingles': 'both', 'The town/Wall/Bricks': 'both', 'The town/Wall/Plaster': 'both',
  'The town/Wall/Corner': 'up', 'The town/Eaves/Repeats sideways': 'across', 'The town/Boardwalk/Repeats sideways': 'across',
  'The town/Lamp/Post': 'up', 'The town/Awning/Pole': 'up',
  'The town/Washing line/Rope': 'across', 'The town/Wire/Cable': 'across', 'The town/Bucket/Rope': 'up',
  'The town/Cuckoo/Spring': 'across',
  'The sky/Cloud floor/Repeats sideways': 'across', 'The sky/Cloud bank/Repeats upwards': 'up',
  'The sky/Balloon/Rope': 'up', 'The sky/Kite/String': 'up', 'The sky/Warm air/Shimmer': 'both', 'The sky/Warm air/Edge': 'up',
  'Effects/Gust/Streak': 'up', 'Interface/Pause/Shade': 'both',
} as const satisfies Partial<Record<SpriteId, 'up' | 'across' | 'both'>>;
export type RepeatId = keyof typeof REPEATS;

/** Boxes of any size: the corners are kept, this many pixels each way, and the rest is repeated. */
export const BOXES = {
  'Interface/Box/Dark': 4, 'Interface/Box/Light': 4, 'Interface/Choice/Waiting': 3, 'Interface/Choice/Picked': 3,
  'Interface/Name box/Empty': 3, 'Interface/Leaderboard/Your row': 3,
} as const satisfies Partial<Record<SpriteId, number>>;
export type BoxId = keyof typeof BOXES;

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

const FITS: Record<LedgeId | SpanId, readonly [number, number]> = { ...LEDGES, ...SPANS };

/** The drawing made for the width nearest to `w`. */
export function nearest<T extends LedgeId | SpanId>(w: number, ids: readonly T[]): T {
  return ids.reduce((a, b) => (Math.abs(FITS[b][0] - w) < Math.abs(FITS[a][0] - w) ? b : a));
}

/** Draw a ledge so that its surface is at `y`. The `sink` rows above that go in `front` too, to hide some of the feet. */
export function ledge(s: Surface, id: LedgeId | SpanId, x: number, y: number, w: number, flip = false, front?: Surface, sink = 9): void {
  const [base, below] = FITS[id];
  const a = lengthened(art(id), w - base);
  const left = Math.round(x + w / 2 - a.w / 2);
  s.blit(a, left, y + below - a.h, { flip });
  const lip = Math.min(sink, a.h - below);
  if (!front || lip <= 0) return;
  const top = new Surface(a.w, lip);
  top.blit(a, 0, lip + below - a.h, { flip });
  front.blit(top, left, y - lip);
}

const onSide = new WeakMap<Surface, Surface>();
/** Rows for columns. */
function sideways(a: Surface): Surface {
  let b = onSide.get(a);
  if (b) return b;
  b = new Surface(a.h, a.w);
  for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) b.data[x * b.w + y] = a.data[y * a.w + x]!;
  onSide.set(a, b);
  return b;
}
/** The same picture `by` rows taller or shorter, cut the same way as `lengthened`. */
export const heightened = (a: Surface, by: number): Surface => (by ? sideways(lengthened(sideways(a), by)) : a);

/** Fill a space with a repeating picture. The pattern is counted from the bottom left corner, moved by (dx, dy). */
export function fill(s: Surface, id: RepeatId, x: number, y: number, w: number, h: number, dx = 0, dy = 0): void {
  const a = art(id);
  const x0 = Math.round(x);
  const y0 = Math.round(y);
  const x1 = Math.round(x + w);
  const y1 = Math.round(y + h);
  for (let j = Math.max(y0, -s.oy); j < Math.min(y1, s.h - s.oy); j++) {
    const row = mod(j - y1 + Math.round(dy), a.h) * a.w;
    for (let i = Math.max(x0, -s.ox); i < Math.min(x1, s.w - s.ox); i++) {
      const c = a.data[row + mod(i - x0 + Math.round(dx), a.w)]!;
      if (c !== CLEAR) s.set(i, j, c);
    }
  }
}

/** Stack a picture from `y1` up to `y0`, with its middle at `x`. */
export function column(s: Surface, id: RepeatId, x: number, y0: number, y1: number, flip = false): void {
  const a = art(id);
  const left = Math.round(x - a.w / 2);
  const top = Math.round(y0);
  for (let y = Math.round(y1); y > top; y -= a.h) {
    if (y - a.h >= top) s.blit(a, left, y - a.h, { flip });
    else {
      const rest = new Surface(a.w, y - top);
      rest.blit(a, 0, rest.h - a.h, { flip });
      s.blit(rest, left, top);
    }
  }
}

/** The same for something that leans and thins out: `at` has the middle and the width of it at each height. Where it is narrower, its middle is left out. */
export function taper(s: Surface, id: RepeatId, y0: number, y1: number, at: (y: number) => { x: number; w: number }): void {
  const a = art(id);
  const bottom = Math.round(y1);
  for (let y = Math.round(y0); y < bottom; y++) {
    const { x, w } = at(y);
    const row = mod(y - bottom, a.h) * a.w;
    const left = Math.round(x - w / 2);
    for (let i = 0; i < w; i++) {
      const c = a.data[row + (i < w / 2 ? i : a.w - w + i)]!;
      if (c !== CLEAR) s.set(left + i, y, c);
    }
  }
}

/** Lay a picture end to end from `x0` to `x1`, with its bottom edge at `y`. */
export function row(s: Surface, id: RepeatId, x0: number, x1: number, y: number): void {
  const a = art(id);
  fill(s, id, x0, y - a.h, x1 - x0, a.h);
}

/** Lay a picture along a line, as if it were rope. It is drawn upright, and followed from its top row down. `solid` draws it all in one colour. */
export function strand(s: Surface, id: RepeatId, x0: number, y0: number, x1: number, y1: number, solid?: number): void {
  const a = art(id);
  const steep = Math.abs(y1 - y0) >= Math.abs(x1 - x0);
  const n = Math.max(1, Math.round(Math.max(Math.abs(y1 - y0), Math.abs(x1 - x0))));
  const half = Math.floor(a.w / 2);
  for (let k = 0; k <= n; k++) {
    const x = Math.round(x0 + ((x1 - x0) * k) / n);
    const y = Math.round(y0 + ((y1 - y0) * k) / n);
    for (let i = 0; i < a.w; i++) {
      const c = a.data[(k % a.h) * a.w + i]!;
      if (c !== CLEAR) s.set(steep ? x + i - half : x, steep ? y : y + i - half, solid ?? c);
    }
  }
}

/** A box of any size, keeping the corners as they are drawn. */
export function box(s: Surface, id: BoxId, x: number, y: number, w: number, h: number): void {
  const a = art(id);
  const cw = Math.min(BOXES[id], Math.floor(w / 2));
  const ch = Math.min(BOXES[id], Math.floor(h / 2));
  const from = (i: number, n: number, corner: number, size: number): number =>
    i < corner ? i : i >= n - corner ? size - (n - i) : corner + ((i - corner) % Math.max(1, size - corner * 2));
  for (let j = 0; j < h; j++) {
    const line = from(j, h, ch, a.h) * a.w;
    for (let i = 0; i < w; i++) {
      const c = a.data[line + from(i, w, cw, a.w)]!;
      if (c !== CLEAR) s.set(x + i, y + j, c);
    }
  }
}

/** Only the first `w` columns and the last `h` rows: for bars that fill up. */
export function part(s: Surface, id: SpriteId, x: number, y: number, w: number, h: number): void {
  const a = art(id);
  for (let j = Math.max(0, a.h - h); j < a.h; j++) for (let i = 0; i < Math.min(w, a.w); i++) {
    const c = a.data[j * a.w + i]!;
    if (c !== CLEAR) s.set(x + i, y + j, c);
  }
}

const smoothed = new WeakMap<Surface, Surface>();

/** Turned clockwise about its middle, or about the middle of its bottom edge, which goes at (x, y). */
export function turn(s: Surface, id: SpriteId, x: number, y: number, angle: number, foot = false): void {
  const a = art(id);
  let big = smoothed.get(a);
  // Pixels come from a smoother copy.
  if (!big) smoothed.set(a, (big = smooth(a)));
  const cos = Math.cos(-angle);
  const sin = Math.sin(-angle);
  const py = foot ? a.h : a.h / 2;
  const reach = Math.ceil(Math.hypot(a.w / 2, py));
  for (let j = -reach; j < reach; j++) for (let i = -reach; i < reach; i++) {
    const u = (i + 0.5) * cos - (j + 0.5) * sin;
    const v = (i + 0.5) * sin + (j + 0.5) * cos;
    const c = big.get((a.w / 2 + u) * SMOOTH, (py + v) * SMOOTH);
    if (c !== CLEAR) s.set(x + i, y + j, c);
  }
}

/** Every dot of a picture made `z` times bigger. */
export function enlarged(s: Surface, a: Surface, x: number, y: number, z: number): void {
  for (let j = 0; j < a.h; j++) for (let i = 0; i < a.w; i++) {
    const c = a.data[j * a.w + i]!;
    if (c !== CLEAR) s.rect(x + i * z, y + j * z, z, z, c);
  }
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** Ordered dots: true where something that is `amount` (0-1) present should show at this pixel. */
const dotted = (x: number, y: number, amount: number): boolean => (BAYER[mod(y, 4) * 4 + mod(x, 4)]! + 0.5) / 16 < amount;

/** Thin out whatever has been drawn around (x, y), so that something behind it can be seen. */
export function parted(s: Surface, x: number, y: number, r: number): void {
  for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
    const d = Math.hypot(i, j) / r;
    if (d < 1 && !dotted(i, j, (d - 0.5) * 2)) s.set(x + i, y + j, CLEAR);
  }
}

/** A picture that is only `present` (0-1) there. `present` may differ from row to row. */
export function faded(s: Surface, a: Surface, x: number, y: number, present: number | ((row: number) => number), flip = false): void {
  for (let j = 0; j < a.h; j++) {
    const amount = typeof present === 'number' ? present : present(j);
    if (amount <= 0) continue;
    for (let i = 0; i < a.w; i++) {
      const c = a.data[j * a.w + (flip ? a.w - 1 - i : i)]!;
      if (c !== CLEAR && dotted(i, j, amount)) s.set(x + i, y + j, c);
    }
  }
}
