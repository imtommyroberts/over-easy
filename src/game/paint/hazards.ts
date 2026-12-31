import { clamp, easeOut, mod, Rng, TAU } from '../../engine/math.ts';
import { BLACK, DIM, FILL, GLOW, LINE, WHITE, YOLK } from '../../engine/palette.ts';
import { CLEAR, inked, Surface } from '../../engine/surface.ts';
import { SPARROW } from '../art/birds.ts';
import type { Hazard, Plat, Updraft } from '../level/types.ts';
import { beatAt, threat } from '../sim.ts';
import { cloudShape, dither, foliage, leaf } from './kit.ts';

/** Seconds until a beat next comes on, or 0 while it is on. */
const until = (h: Hazard, t: number): number => {
  const u = beatAt(h.beat!, t);
  return u < h.beat!.on ? 0 : (1 - u) * h.beat!.period;
};

/** `t` must be the simulation's own clock, or what you see is not what hits you. */
export function drawHazard(s: Surface, h: Hazard, t: number): void {
  if (h.look === 'bramble') bramble(s, h);
  else if (h.look === 'acorn') acorn(s, h, t);
  else if (h.look === 'cuckoo') cuckoo(s, h, t);
  else spark(s, h, t);
}

function bramble(s: Surface, h: Hazard): void {
  const base = h.y + h.h;
  const rng = new Rng(h.id * 77 + 3);
  for (let i = 0; i < h.w; i += 3) {
    const tall = rng.int(4, h.h + 1);
    const tipX = h.x + i + rng.int(-1, 2);
    s.line(h.x + i, base - 1, tipX, base - tall, LINE);
    s.set(tipX, base - tall, YOLK);
    s.set(h.x + i + (i % 2 ? 1 : -1), base - 3, LINE);
  }
  s.rect(h.x - 1, base - 1, h.w + 2, 1, LINE);
}

function acorn(s: Surface, h: Hazard, t: number): void {
  const cx = h.x + h.w / 2;
  const wait = until(h, t);
  // The jay, on a twig that is not for standing on. It ducks just before letting go.
  const right = cx > 160;
  const root = right ? 320 : 0;
  s.line(root, h.y - 1, cx + (right ? -7 : 7), h.y - 5, DIM);
  foliage(s, new Rng(h.id * 9 + 1), cx + (right ? 14 : -14), h.y - 3, 5, 4, [DIM]);
  const ducking = wait > 0 && wait < 0.55;
  const jay = ducking && (t * 14) % 2 < 1 ? SPARROW.peck : SPARROW.stand;
  s.blit(jay, cx - jay.w / 2 + (right ? 3 : -3), h.y - 5 - jay.h + 1, { flip: right });
  s.rect(cx + (right ? 1 : -4), h.y - 5 - jay.h, 3, 2, YOLK);
  if (ducking) return nut(s, cx, h.y - 3);
  const fallen = threat(h, t);
  if (fallen >= 0) return nut(s, cx, h.y + fallen + 4);
  // Bits, for a moment, where it landed.
  const since = beatAt(h.beat!, t) * h.beat!.period - h.beat!.on * h.beat!.period;
  if (since < 0.22) for (const d of [-1, 1]) s.rect(cx + d * (3 + since * 40), h.y + h.drop + 6 - since * 30 + since * since * 130, 2, 2, YOLK);
}

function nut(s: Surface, cx: number, cy: number): void {
  s.rect(cx - 3, cy - 3, 7, 7, BLACK);
  s.rect(cx - 2, cy - 1, 5, 4, YOLK);
  s.rect(cx - 1, cy + 3, 3, 1, YOLK);
  s.rect(cx - 3, cy - 3, 7, 2, LINE);
  s.set(cx, cy - 4, LINE);
}

function cuckoo(s: Surface, h: Hazard, t: number): void {
  const wall = h.dir > 0 ? h.x : h.x + h.w;
  const d = h.dir;
  const box = (from: number, y: number, w: number, tall: number, c: number): void => s.rect(d > 0 ? wall + from : wall - from - w, y, w, tall, c);
  const wait = until(h, t);
  // The door is part of the wall behind, so it always shows where to be careful.
  box(-11, h.y - 2, 11, h.h + 3, LINE);
  box(-10, h.y - 1, 9, h.h + 1, BLACK);
  if (wait > 0.5) {
    box(-9, h.y, 3, h.h - 1, DIM);
    box(-5, h.y, 3, h.h - 1, DIM);
    return;
  }
  if (wait > 0) {
    // Somebody is about to come out.
    if ((t * 12) % 2 < 1) box(-6, h.y + 3, 3, 3, YOLK);
    return;
  }
  const u = beatAt(h.beat!, t) / h.beat!.on;
  const out = Math.round((h.w - 6) * (u < 0.75 ? easeOut(clamp(u * 7, 0, 1)) : 1 - (u - 0.75) * 4));
  for (let i = -6; i < out - 2; i += 3) box(i, h.y + (mod(i / 3, 2) ? 4 : 7), 3, 2, LINE);
  const cy = h.y + 5;
  const cx = wall + d * (out - 2);
  s.disc(cx, cy, 6, BLACK);
  s.disc(cx, cy, 5, YOLK);
  s.rect(cx + d * 1 - 1, cy - 2, 2, 2, BLACK);
  s.rect(d > 0 ? cx + 4 : cx - 9, cy - 1, 5, 1, WHITE);
  s.rect(d > 0 ? cx + 4 : cx - 8, cy + 1, 4, 1, WHITE);
  s.rect(cx - 1, cy - 8, 1, 3, YOLK);
  s.rect(cx + 1, cy - 7, 1, 2, YOLK);
}

function spark(s: Surface, h: Hazard, t: number): void {
  const base = h.y + h.h;
  const wait = until(h, t);
  if (wait > 0.9) return;
  const live = wait === 0;
  const rng = new Rng(h.id * 31 + Math.floor(t * (live ? 30 : 16)));
  const n = live ? 6 : 2;
  for (let k = 0; k < n; k++) {
    let x = h.x + rng.range(2, h.w - 3);
    let y = base - 1;
    const tall = live ? 13 : 5;
    while (y > base - tall) {
      const nx = clamp(x + rng.range(-4, 4), h.x, h.x + h.w);
      s.line(x, y, nx, y - 3, live && k % 2 ? WHITE : YOLK, live ? 2 : 1);
      x = nx;
      y -= 3;
    }
  }
  // Its eyes light up as well.
  for (const d of [-6, 4]) s.rect(h.x + h.w / 2 + d, base + 5, 3, 2, YOLK);
}

/** A cloud in a mood. Dark right through, so it is never mistaken for the other kind. */
export function paintStorm(s: Surface, p: Plat): void {
  const rng = new Rng(p.id * 71 + 3);
  const { x, y, w } = p;
  inked(s, x - 3, y - 5, w + 6, 28, (m) => cloudShape(m, rng, x, y, w, 11), LINE, LINE);
  s.rect(x + 3, y + 2, w - 6, 1, DIM);
  const cx = x + w / 2;
  for (const d of [-1, 1]) {
    s.rect(cx + (d < 0 ? -6 : 4), y + 5, 3, 2, FILL);
    s.line(cx + d * 3, y + 4, cx + d * 8, y + 2, FILL);
  }
}

/** Warm air: wavering strokes going up, thinning out at the top. */
export function drawUpdraft(s: Surface, u: Updraft, t: number): void {
  const tall = u.y1 - u.y0;
  const wide = u.x1 - u.x0;
  // A paler shaft, drifting up in dots and fading towards the top.
  const rise = Math.floor(t * 40);
  for (let y = 0; y < tall; y++) for (let x = 0; x < wide; x++) {
    if (dither(x, y + rise, 0.42 * Math.min(1, (y + 14) / 60))) s.set(u.x0 + x, u.y0 + y, GLOW);
  }
  for (let i = 0; i < 14; i++) {
    const up = mod(t * (62 + (i % 3) * 14) + i * tall * 0.618, tall);
    const x = u.x0 + 3 + mod(i * 0.382, 1) * (wide - 6);
    const len = up > tall * 0.8 ? 4 : 9;
    for (let j = 0; j < len; j++) {
      const y = u.y1 - up + j;
      if (y < u.y1) s.rect(x + Math.sin(y * 0.16 + t * 2) * 2, y, 2, 1, WHITE);
    }
  }
  // Loose dots down either side mark where it stops.
  for (let y = 0; y < tall; y += 7) for (const x of [u.x0, u.x1 - 1]) s.rect(x, u.y1 - mod(y + t * 40, tall), 1, 2, DIM);
}

/** A young branch. `at` gives the height of its top under each x. */
export function drawSapling(s: Surface, p: Plat, at: (x: number) => number): void {
  const { x, w } = p;
  const rooted = p.side === 'r';
  const rng = new Rng(p.id * 211);
  for (let i = 0; i < w; i++) {
    const u = rooted ? 1 - i / w : i / w;
    const y = Math.round(at(x + i + 0.5));
    s.rect(x + i, y + 1, 1, 2 + Math.round((1 - u) * 2), FILL);
    s.rect(x + i, y, 1, 2, LINE);
    s.set(x + i, y + 3 + Math.round((1 - u) * 2), LINE);
    if (i % 8 === 5) leaf(s, x + i, y + 5, rng.pick([1, 2, 3]), rng.chance(0.5) ? LINE : DIM);
  }
  const tip = rooted ? x : x + w - 1;
  const y = Math.round(at(tip));
  // One bright bud on the end: these are the springy ones.
  s.rect(tip - 1, y - 1, 3, 3, YOLK);
  for (const d of [0, 1, 2]) leaf(s, tip + (rooted ? 3 : -3) * d, y + 4 + d, rooted ? 3 : 1, d % 2 ? DIM : LINE);
}

/** A shutter hinged at the wall: flat out while you can stand on it, folded up when you cannot. */
export function drawShutter(s: Surface, p: Plat, t: number): void {
  const { x, y, w } = p;
  const u = beatAt(p.beat!, t);
  const left = p.side === 'l';
  const wall = left ? x : x + w;
  const open = u < p.beat!.on;
  const wait = (open ? p.beat!.on - u : 1 - u) * p.beat!.period;
  const rattle = wait < 0.5 ? Math.round(Math.sin(t * 60)) : 0;
  if (open) {
    s.rect(x, y + rattle, w, 5, FILL);
    s.frame(x, y + rattle, w, 5, LINE);
    s.rect(x, y + 1 + rattle, w, 1, LINE);
    for (let i = 4; i < w - 2; i += 4) s.rect(x + i, y + 2 + rattle, 1, 2, DIM);
    // A warning light on the end, so the colour says it before the rattle does.
    if (wait < 0.5) s.rect(left ? x + w - 3 : x, y + rattle, 3, 5, YOLK);
    s.line(wall, y + 13, wall + (left ? 9 : -9), y + 5, DIM);
    return;
  }
  const fx = left ? wall : wall - 5;
  s.rect(fx + rattle, y - w + 4, 5, w, FILL);
  s.frame(fx + rattle, y - w + 4, 5, w, DIM);
  for (let i = 4; i < w - 2; i += 4) s.rect(fx + 1 + rattle, y - w + 4 + i, 3, 1, DIM);
  // Ghost of where it will be.
  for (let i = 0; i < w; i += 4) s.rect(x + i, y, 2, 1, DIM);
}

const FEATHER = new Map<number, Surface>();

export function drawFeather(s: Surface, p: Plat, x: number, y: number, t: number): void {
  let art = FEATHER.get(p.w);
  if (!art) {
    art = new Surface(p.w + 8, 16).at(4, 4);
    for (let i = 0; i < p.w; i++) {
      const u = i / (p.w - 1);
      const deep = 2 + Math.round(Math.sin(clamp(u * 1.15, 0, 1) * Math.PI) * 5);
      art.rect(i, 0, 1, deep, i % 6 === 5 ? DIM : WHITE);
      art.set(i, deep, LINE);
      art.rect(i, 0, 1, 2, LINE);
    }
    art.rect(p.w, 1, 3, 1, LINE);
    art.rect(-1, 0, 1, 3, LINE);
    FEATHER.set(p.w, art);
  }
  const path = p.path;
  if (path?.kind !== 'fall') return;
  const u = mod(t / path.period + path.phase, 1);
  const present = clamp(Math.min(u, 1 - u) / 0.07, 0, 1);
  const flip = Math.cos(TAU * u * 2) < 0;
  if (present === 1) return s.blit(art, x - 4, y - 4, { flip });
  for (let j = 0; j < art.h; j++) for (let i = 0; i < art.w; i++) {
    const c = art.data[j * art.w + i]!;
    if (c !== CLEAR && dither(i, j, present)) s.set(x - 4 + i, y - 4 + j, c);
  }
}
