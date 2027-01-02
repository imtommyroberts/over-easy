import { mod } from '../../engine/math.ts';
import { BLACK, DIM, GLOW, MID, RED, WHITE, WHITE_1, WINE } from '../../engine/palette.ts';
import { sprite } from '../../engine/sprite.ts';
import { CLEAR, Surface } from '../../engine/surface.ts';
import type { BlitOptions } from '../../engine/surface.ts';
import { SPRITES } from './sprites.ts';
import { onWear, style } from './style.ts';

export type SpriteId = keyof typeof SPRITES;

const made = new Map<SpriteId, Surface>();
onWear(() => made.clear());

/** A sprite from the list. Shared, so copy it before drawing on it. */
export function art(id: SpriteId): Surface {
  let s = made.get(id);
  if (!s) made.set(id, (s = sprite(style.sprites[id] ?? SPRITES[id])));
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
  'The tree/Branch/Growing': [42, 17],
  'The tree/Young branch/Bending': [39, 8],
  'The tree/Twig/Crumbling': [36, 6],
  'The tree/Bracket fungus/Growing': [17, 8],
  'The tree/Hanging nest/Swinging': [21, 13],
  'The woods/Log/Fallen': [43, 14],
  'The town/Plank/For standing on': [28, 7],
  'The town/Balcony/For standing on': [40, 8],
  'The town/Shutter/Open': [26, 6],
  'The town/Treehouse/Roof': [30, 20],
  'The town/Shop sign/Hanging': [24, 17],
  'The town/Awning/Striped': [44, 13],
  'The town/Bucket/On its rope': [20, 12],
  'The sky/Cloud/For standing on': [26, 14],
  'The sky/Storm cloud/Calm': [32, 17],
  'The sky/Storm cloud/About to strike': [32, 17],
  'The sky/Thin cloud/Crumbling': [26, 12],
  'The sky/Kite/Flying': [26, 19],
} as const satisfies Partial<Record<SpriteId, readonly [number, number]>>;
export type LedgeId = keyof typeof LEDGES;

/** Other things that come in several widths, in the same form. Nobody stands on these, or not on top of them. */
export const SPANS = {
  'The tree/Jay branch/Not for standing on': [52, 6],
  'The tree/Limb/Bark': [42, 64],
  'The town/Crate/Wooden': [24, 20],
  'The town/Treehouse/Walls': [24, 40],
  'The town/Shutter/Shut': [6, 26],
  'The sky/High cloud/Streak': [96, 5],
} as const satisfies Partial<Record<SpriteId, readonly [number, number]>>;
export type SpanId = keyof typeof SPANS;

/** Drawings that are repeated to fill a space, and which way. */
export const REPEATS = {
  'The tree/Trunk/Bark': 'up', 'The tree/Rope/Hanging': 'up',
  'The woods/Edge tree/Bark': 'up', 'The woods/Edge tree/In the dark': 'both',
  'The woods/Distant tree/Far': 'up', 'The woods/Distant tree/Near': 'up', 'The woods/Bushes/Repeats sideways': 'across',
  'The woods/Forest floor/Repeats sideways': 'across', 'The woods/Grass/In front': 'across', 'The woods/Canopy/Repeats sideways': 'across',
  'The town/House/Boards': 'both', 'The town/House/Corner': 'up', 'The town/House/Eaves': 'across', 'The town/Distant house/Wall': 'up', 'The town/Far house/Wall': 'up',
  'The town/Boardwalk/Repeats sideways': 'across', 'The town/Strut/Wooden': 'up',
  'The town/Washing line/Rope': 'across', 'The town/Cuckoo/Spring': 'across',
  'The sky/Cloud floor/Repeats sideways': 'across', 'The sky/Cloud bank/Repeats upwards': 'up',
  'Effects/Gust/Streak': 'up', 'Interface/Pause/Shade': 'both',
} as const satisfies Partial<Record<SpriteId, 'up' | 'across' | 'both'>>;
export type RepeatId = keyof typeof REPEATS;

/** Boxes of any size: the corners are kept, this many pixels each way, and the rest is repeated. */
export const BOXES = {
  'Interface/Box/Dark': 4, 'Interface/Box/Light': 4, 'Interface/Choice/Waiting': 3, 'Interface/Choice/Picked': 3,
  'Interface/Name box/Empty': 3, 'Interface/Leaderboard/Your row': 3,
  // Nearly all corner, so that the dashes match at both ends whatever the width.
  'Effects/Outline/Where a ledge comes back': 24,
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
  const most = Math.min(Math.abs(by), Math.max(1, Math.floor(a.w / 3)));
  const unlike = (i: number, j: number): number => {
    let n = 0;
    for (let y = 0; y < a.h; y++) if (a.get(i, y) !== a.get(j, y)) n++;
    return n;
  };
  /** Rather a wider post than a wider gap. */
  const empty = (i: number): number => (style.tile ? Array.from({ length: a.h }, (_, y) => a.get(i, y)).filter((c) => c === BLACK).length * 0.05 : 0);
  let cut = 1;
  let k = most;
  let least = Infinity;
  // Flat colours and even patterns show a bad cut, so those may be cut in several places.
  for (let n = most; n >= (style.tile ? 1 : most); n--) for (let x = Math.max(1, Math.floor(a.w * 0.22)); x + n < a.w * 0.8; x++) {
    const cost = unlike(x, x + n) + unlike(x - 1, x + n - 1) + Math.abs(x + n / 2 - a.w / 2) * 0.05 + (most - n) * 0.6 + empty(x);
    if (cost < least) {
      least = cost;
      cut = x;
      k = n;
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

/** Draw a ledge so that its surface is at `y`. The `sink` rows above that go in `front` too, to hide some of the feet. */
export function ledge(s: Surface, id: LedgeId | SpanId, x: number, y: number, w: number, flip = false, front?: Surface, sink = 9, remap?: Uint8Array): void {
  const [base, below] = FITS[id];
  const a = lengthened(art(id), w - base);
  const left = Math.round(x + w / 2 - a.w / 2);
  s.blit(a, left, y + below - a.h, { flip, remap });
  const lip = Math.min(sink, a.h - below);
  if (!front || lip <= 0) return;
  const top = new Surface(a.w, lip);
  top.blit(a, 0, lip + below - a.h, { flip });
  front.blit(top, left, y - lip);
}

/** A dashed line round the place a ledge has gone from and will come back to. The rows left empty under its picture are not counted. */
export function outline(s: Surface, id: LedgeId, x: number, y: number, w: number): void {
  const [base, below] = LEDGES[id];
  const a = art(id);
  let last = a.h;
  while (last > 1 && a.data.subarray((last - 1) * a.w, last * a.w).every((c) => c === CLEAR)) last--;
  const wide = a.w + w - base;
  box(s, 'Effects/Outline/Where a ledge comes back', Math.round(x + w / 2 - wide / 2), y + below - a.h, wide, last);
}

/** White paint turned red, for a warning. */
export const ALARM = Uint8Array.from({ length: 256 }, (_, c) => (c === WHITE ? RED : c === WHITE_1 ? WINE : c));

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

/** A span cut to fit both ways, with its top left corner at (x, y). */
export function slab(s: Surface, id: SpanId, x: number, y: number, w: number, h: number): void {
  const a = art(id);
  const fitted = heightened(lengthened(a, w - SPANS[id][0]), h - a.h);
  s.blit(fitted, x + w / 2 - fitted.w / 2, y);
}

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

/** The same for something that leans and thins out: `at` has the middle and the width of it at each height. Where it is narrower, its edges close in over the rest, and nothing between them moves. */
export function taper(s: Surface, id: RepeatId, y0: number, y1: number, at: (y: number) => { x: number; w: number }): void {
  const a = art(id);
  const bottom = Math.round(y1);
  for (let y = Math.round(y0); y < bottom; y++) {
    const { x, w } = at(y);
    const row = mod(y - bottom, a.h) * a.w;
    const left = Math.round(x - w / 2);
    const aside = left - Math.round(x - a.w / 2);
    for (let i = 0; i < w; i++) {
      const c = a.data[row + (i === 0 ? 0 : i === w - 1 ? a.w - 1 : i + aside)]!;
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

/** Put the lights out in part of a picture: the windows and the lamp go dark, and the light on the stones goes with them. For houses with nobody in. */
export function unlit(s: Surface, x: number, y: number, w: number, h: number): void {
  for (let j = Math.max(y, -s.oy); j < Math.min(y + h, s.h - s.oy); j++) for (let i = Math.max(x, -s.ox); i < Math.min(x + w, s.w - s.ox); i++) {
    const c = s.get(i, j);
    if (c === GLOW) s.set(i, j, BLACK);
    else if (c === MID) s.set(i, j, DIM);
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

const turned = new Map<Surface, Surface[]>();
/** A square picture turned clockwise by quarters. Any other angle would break up its pixels. */
export function quartered(a: Surface, quarters: number): Surface {
  let all = turned.get(a);
  if (!all) {
    all = [a];
    for (let n = 1; n < 4; n++) {
      const was = all[n - 1]!;
      const b = new Surface(was.h, was.w);
      for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) b.data[y * b.w + x] = was.data[(was.h - 1 - x) * was.w + y]!;
      all.push(b);
    }
    turned.set(a, all);
  }
  return all[mod(Math.round(quarters), 4)]!;
}
/** The same, with its middle at (x, y). */
export function wheel(s: Surface, id: SpriteId, x: number, y: number, quarters: number): void {
  const a = quartered(art(id), quarters);
  s.blit(a, x - a.w / 2, y - a.h / 2);
}

/** Something coming out of a wall at `wall`, towards `dir`, so far. What is still inside is not drawn. */
export function emerge(s: Surface, id: SpriteId, wall: number, y: number, dir: number, out: number): void {
  const a = art(id);
  const n = Math.min(a.w, Math.round(out));
  if (n <= 0) return;
  const seen = new Surface(n, a.h);
  seen.blit(a, dir > 0 ? n - a.w : 0, 0, { flip: dir < 0 });
  s.blit(seen, dir > 0 ? wall + Math.round(out) - n : wall - Math.round(out), y - a.h);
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
  // An old machine cannot draw half of something, so it draws it every other moment.
  const blink = typeof present === 'number' ? present : 1;
  if (!style.dots && blink < 1) return blink > 0 && Math.floor(blink * 12) % 2 ? s.blit(a, x, y, { flip }) : undefined;
  for (let j = 0; j < a.h; j++) {
    const amount = typeof present === 'number' ? present : present(j);
    if (amount <= 0) continue;
    for (let i = 0; i < a.w; i++) {
      const c = a.data[j * a.w + (flip ? a.w - 1 - i : i)]!;
      if (c !== CLEAR && dotted(i, j, amount)) s.set(x + i, y + j, c);
    }
  }
}
