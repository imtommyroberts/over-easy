import { Rng } from '../../engine/math.ts';
import { DIM, FAR, FILL, LINE, MID, SKY, YOLK } from '../../engine/palette.ts';
import { inked, Surface } from '../../engine/surface.ts';
import type { Plat, Section } from '../level/types.ts';
import { foliage, grain, leaf, wander, within } from './kit.ts';

const TRUNK_L = 128;
const TRUNK_R = 192;

/** Everything behind the platforms. */
export function paintForestBackdrop(s: Surface, sec: Section): void {
  const rng = new Rng(11);
  const top = sec.top + 6;
  const h = sec.floor - top;

  // Two spindly trees that hold up the nest boxes.
  for (const [x, w] of [[60, 9], [260, 10]] as const) {
    const sway = wander(rng, h, 3, 90);
    for (let i = 0; i < h; i++) {
      const y = sec.floor - i;
      const thin = w * (1 - (i / h) * 0.35);
      s.rect(x + sway[i]!, y, thin, 1, MID);
    }
    for (let i = 60; i < h - 40; i += rng.int(46, 90)) {
      const dir = rng.chance(0.5) ? 1 : -1;
      const y = sec.floor - i;
      const len = rng.int(10, 22);
      s.line(x + 4, y, x + 4 + dir * len, y - len * 0.6, MID, 2);
      foliage(s, rng, x + 4 + dir * len, y - len * 0.6, 9, 9, [MID, MID, DIM]);
    }
  }

  // The great trunk, flaring into roots at the bottom.
  const left = wander(rng, h, 2.5, 34);
  const right = wander(rng, h, 2.5, 38);
  for (let i = 0; i < h; i++) {
    const flare = i < 70 ? ((70 - i) / 70) ** 3 * 46 : 0;
    const x0 = Math.round(TRUNK_L + 2 + left[i]! - flare);
    const x1 = Math.round(TRUNK_R - 2 + right[i]! + flare);
    s.rect(x0, sec.floor - 1 - i, x1 - x0, 1, MID);
  }
  within(s, MID, (t) => grain(t, rng, TRUNK_L - 4, top, 72, h, FAR, 0.75), TRUNK_L - 4, top, 72, h);
  within(s, MID, (t) => grain(t, rng, TRUNK_L - 4, top, 72, h, DIM, 0.16), TRUNK_L - 4, top, 72, h);
  // Knots.
  for (let y = sec.floor - 110; y > top; y -= rng.int(90, 170)) {
    const x = rng.int(TRUNK_L + 14, TRUNK_R - 14);
    s.ellipse(x, y, 7, 9, FAR);
    s.ellipse(x, y, 5, 7, MID);
    s.ellipse(x, y, 3, 4, FAR);
  }
}

/** The neighbouring trees that wall the forest in. Kickable, so they get a hard bright edge. */
export function paintForestEdges(s: Surface, sec: Section, margin: number, field: number): void {
  const rng = new Rng(23);
  const h = sec.floor - sec.top;
  for (const right of [false, true]) {
    const x0 = right ? field : -margin;
    s.rect(x0, sec.top, margin, h, FILL);
    grain(s, rng, right ? x0 + 3 : x0, sec.top, margin - 3, h, MID, 0.7);
    grain(s, rng, right ? x0 + 3 : x0 + margin - 34, sec.top, 30, h, DIM, 0.32);
    const ex = right ? field : -1;
    s.rect(ex, sec.top, 1, h, LINE);
    // Bark lifting off the edge, always away from the playfield so the wall stays honest.
    const inward = right ? 1 : -1;
    for (let y = sec.top + 10; y < sec.floor - 8; y += rng.int(9, 26)) {
      const len = rng.int(4, 13);
      s.rect(ex + inward * 2, y, 1, len, rng.chance(0.4) ? LINE : DIM);
      if (rng.chance(0.3)) s.rect(ex + inward, y + len, 1, 1, LINE);
    }
    for (let y = sec.top + 80; y < sec.floor - 90; y += rng.int(120, 210)) {
      const cx = ex + inward * rng.int(13, 18);
      s.ellipse(cx, y, 7, 10, LINE);
      s.ellipse(cx, y, 6, 9, FILL);
      s.ellipse(cx, y, 4, 6, DIM);
      s.ellipse(cx, y, 3, 5, FILL);
    }
  }
}

export function paintForestFloor(s: Surface, front: Surface, sec: Section, margin: number, field: number): void {
  const rng = new Rng(31);
  const y = sec.floor;
  s.rect(-margin, y, field + margin * 2, 120, FILL);
  s.rect(-margin, y, field + margin * 2, 1, LINE);
  for (let i = 0; i < 150; i++) {
    const x = rng.int(-margin, field + margin);
    const d = rng.int(4, 90);
    if (rng.next() > d / 110) s.rect(x, y + d, rng.int(1, 4), 1, rng.chance(0.3) ? LINE : DIM);
  }
  // Roots breaking the surface, stones, one fossil nobody will notice.
  for (const x of [92, 108, 214, 232]) {
    s.line(x, y + 2, x + (x < 160 ? -14 : 14), y + 9, DIM);
    s.line(x, y + 3, x + (x < 160 ? -14 : 14), y + 10, DIM);
  }
  s.ellipse(48, y + 34, 9, 5, DIM);
  s.ellipse(48, y + 34, 8, 4, FILL);
  s.ellipse(262, y + 22, 6, 3, DIM);
  // Grass: mostly in front, so feet sink into it a little.
  for (let x = -margin; x < field + margin; x += rng.int(3, 11)) {
    const t = rng.chance(0.55) ? front : s;
    const tall = rng.int(2, 5);
    t.rect(x, y - tall, 1, tall, rng.chance(0.75) ? LINE : DIM);
    if (rng.chance(0.6)) t.rect(x + 1, y - tall + 2, 1, tall - 2, LINE);
    if (rng.chance(0.4)) t.set(x - 1, y - tall + 1, LINE);
  }
  // The owl's stump.
  inked(s, 101, y - 10, 22, 11, (m) => {
    for (let j = 0; j < 11; j++) m.rect(103 - Math.max(0, j - 7), y - 10 + j, 18 + Math.max(0, j - 7) * 2, 1, 0);
  }, FILL, LINE, (t) => grain(t, rng, 103, y - 8, 18, 9, DIM, 0.8));
  s.rect(103, y - 9, 18, 1, LINE);
  for (const [x, tall] of [[18, 9], [30, 7], [134, 8], [246, 10], [256, 7], [302, 9]] as const) {
    s.rect(x, y - tall, 1, tall, LINE);
    s.set(x - 1, y - tall, LINE);
    s.set(x + 1, y - tall, LINE);
    s.set(x, y - tall - 1, LINE);
    s.set(x, y - tall, YOLK);
  }
}

/** A bough growing out of a trunk (`side` says which end is attached). */
export function paintBranch(s: Surface, front: Surface, p: Plat): void {
  const rng = new Rng(p.id * 7919 + 5);
  const { x, y, w } = p;
  const rooted = p.side === 'r' ? 1 : -1;
  const under = wander(rng, w + 8, 1.3, 7);
  const x0 = rooted < 0 ? x - 3 : x;
  const span = w + 3;
  inked(s, x0, y, span, 22, (m) => {
    for (let i = 0; i < span; i++) {
      const u = rooted < 0 ? i / span : 1 - i / span; // 0 at the trunk, 1 at the tip
      const thick = 4 + (1 - u) * 5 + Math.max(0, 0.16 - u) * 46 + under[i]!;
      m.rect(x0 + i, y, 1, Math.max(3, thick), 0);
    }
  }, FILL, LINE, (t) => {
    grain(t, rng, x0 + 3, y + 2, span - 6, 7, DIM, 0.6, false);
  });
  s.rect(rooted < 0 ? x : x + 1, y + 1, w - 1, 1, LINE);
  // Sprigs under the tip, tufts on top.
  const tip = rooted < 0 ? x + w : x;
  for (let i = 0; i < 3; i++) {
    const sx = tip + rooted * rng.int(3, Math.floor(w * 0.6));
    const drop = rng.int(4, 9);
    s.line(sx, y + 5, sx - rooted * 3, y + 5 + drop, LINE);
    foliage(s, rng, sx - rooted * 3, y + 6 + drop, 4, 4, [LINE, DIM, DIM]);
  }
  foliage(s, rng, tip, y + 4, 6, 6, [LINE, DIM]);
  for (let i = 4; i < w - 3; i += rng.int(6, 17)) {
    const t = rng.chance(0.6) ? front : s;
    t.rect(x + i, y - 2, 1, 2, LINE);
    if (rng.chance(0.5)) t.set(x + i + 1, y - 1, LINE);
    if (rng.chance(0.35)) t.set(x + i - 1, y - 3, LINE);
  }
}

/** Bracket fungus on the face of the trunk. */
export function paintShelf(s: Surface, p: Plat): void {
  const { x, y, w } = p;
  const rng = new Rng(p.id * 313);
  const cap = (cx: number, cy: number, half: number, deep: number): void => {
    inked(s, cx - half, cy, half * 2, deep, (m) => {
      for (let j = 0; j < deep; j++) {
        const k = Math.sqrt(1 - (j / deep) ** 2);
        m.rect(cx - half * k, cy + j, half * 2 * k, 1, 0);
      }
    }, FILL, LINE, (t) => {
      for (let i = -half + 4; i < half - 2; i += 4) t.line(cx + i, cy + 3, cx + i * 0.5, cy + deep - 2, DIM);
    });
    s.rect(cx - half, cy + 1, half * 2, 1, LINE);
  };
  if (w > 60) {
    // The hollow's floor: a slab, not a mushroom.
    inked(s, x, y, w, 9, (m) => m.rect(x, y, w, 9, 0), FILL, LINE, (t) => grain(t, rng, x, y + 1, w, 7, DIM, 0.7, false));
    return;
  }
  cap(x + w / 2, y, w / 2, 9);
  cap(x + w / 2 + rng.pick([-7, 7]), y + 14, w * 0.24, 5);
}

/** Inside-out tree: the walls you kick between. */
export function paintHollow(s: Surface, walls: readonly Plat[], floor: Plat): void {
  const rng = new Rng(77);
  const l = walls.find((p) => p.side === 'l')!;
  const r = walls.find((p) => p.side === 'r')!;
  s.rect(l.x + l.w, l.y, r.x - l.x - l.w, floor.y - l.y, SKY);
  // Light leaking in from the top.
  for (let i = 0; i < 26; i++) s.rect(l.x + l.w + 2 + (i % 5) * 7, l.y + 6 + i * 7, 1, rng.int(2, 6), MID);
  for (const p of [l, r]) {
    s.rect(p.x, p.y, p.w, p.h, FILL);
    grain(s, rng, p.x, p.y + 3, p.w, p.h - 5, DIM, 0.55);
    s.rect(p.x, p.y, 1, p.h, LINE);
    s.rect(p.x + p.w - 1, p.y, 1, p.h, LINE);
    s.rect(p.x, p.y, p.w, 2, LINE);
    s.rect(p.x, p.y + p.h - 1, p.w, 1, LINE);
    // Splintered crown.
    for (let i = 0; i < p.w; i += 3) s.rect(p.x + i, p.y - rng.int(0, 2), 1, 2, LINE);
  }
}

export function paintLog(s: Surface, p: Plat): void {
  const { x, y, w, h } = p;
  inked(s, x, y, w, h, (m) => {
    m.rect(x + 2, y, w - 4, h, 0);
    m.rect(x, y + 2, w, h - 4, 0);
  }, FILL, LINE, (t) => grain(t, new Rng(9), x + 10, y + 1, w - 12, h - 2, DIM, 0.8, false));
  s.ellipse(x + 6, y + h / 2, 6, h / 2, LINE);
  s.ellipse(x + 6, y + h / 2, 5, h / 2 - 1, FILL);
  s.ellipse(x + 6, y + h / 2, 3, h / 2 - 3, LINE);
  s.ellipse(x + 6, y + h / 2, 2, h / 2 - 4, FILL);
  s.rect(x + 6, y + 1, w - 9, 1, LINE);
  leaf(s, x + w - 8, y - 2, 6, LINE);
  s.rect(x + w - 8, y - 2, 1, 3, LINE);
}

export function paintStump(s: Surface, p: Plat): void {
  const { x, y, w, h } = p;
  const rng = new Rng(5);
  inked(s, x - 8, y, w + 8, h, (m) => {
    for (let j = 0; j < h; j++) {
      const flare = Math.max(0, (j - h + 12) / 12) ** 2 * 8;
      m.rect(x - flare, y + j, w + flare, 1, 0);
    }
  }, FILL, LINE, (t) => grain(t, rng, x, y + 5, w, h - 6, DIM, 0.7));
  s.rect(x, y + 1, w, 1, LINE);
  s.rect(x + 3, y + 4, w - 6, 1, DIM);
}

/** A bird box nailed to a spindly tree. You stand on its lid. */
export function paintNestbox(s: Surface, p: Plat): void {
  const { x, y, w } = p;
  s.rect(x + 3, y + 4, w - 6, 20, FILL);
  s.frame(x + 3, y + 4, w - 6, 20, LINE);
  s.disc(x + w / 2, y + 12, 4, LINE);
  s.disc(x + w / 2, y + 12, 3, YOLK);
  s.rect(x + w / 2 - 1, y + 18, 2, 3, LINE);
  s.rect(x, y, w, 4, FILL);
  s.frame(x, y, w, 4, LINE);
  s.rect(x, y + 1, w, 1, LINE);
}

/** The leafy ceiling that is also the floor of the town. */
export function paintCanopy(s: Surface, sec: Section, margin: number, field: number): void {
  const rng = new Rng(41);
  const y = sec.top;
  for (let x = -margin; x < field + margin; x += 5) {
    foliage(s, rng, x, y + 18 + Math.sin(x * 0.05) * 5, 13, 5, [MID, MID, DIM]);
    if (rng.chance(0.4)) foliage(s, rng, x, y + 34, 12, 3, [MID, FAR]);
    if (rng.chance(0.22)) foliage(s, rng, x, y + 14, 8, 2, [LINE]);
  }
}

/** Distant trunks, drawn into the slow parallax layers. */
export function paintFarForest(far: Surface, near: Surface, y0f: number, y1f: number, y0n: number, y1n: number): void {
  const rng = new Rng(3);
  for (let x = -10; x < far.w; x += rng.int(24, 52)) {
    const w = rng.int(7, 18);
    const lean = rng.range(-0.02, 0.02);
    for (let y = y0f; y < y1f; y++) far.rect(x + (y - y0f) * lean, y, w, 1, FAR);
    for (let y = y0f + rng.int(10, 60); y < y1f - 20; y += rng.int(40, 90)) {
      const dir = rng.chance(0.5) ? 1 : -1;
      far.line(x + w / 2, y, x + w / 2 + dir * rng.int(14, 30), y - rng.int(8, 20), FAR, 3);
    }
  }
  for (let x = 6; x < near.w; x += rng.int(90, 150)) {
    const w = rng.int(10, 20);
    const edge = wander(rng, y1n - y0n, 2, 30);
    for (let y = y0n; y < y1n; y++) near.rect(x + edge[y - y0n]!, y, w, 1, FAR);
    for (let y = y0n + 20; y < y1n; y += rng.int(50, 120)) {
      const dir = rng.chance(0.5) ? 1 : -1;
      const len = rng.int(16, 38);
      near.line(x + w / 2, y, x + w / 2 + dir * len, y - len * 0.5, FAR, 3);
      foliage(near, rng, x + w / 2 + dir * len, y - len * 0.5, 14, 16, [FAR]);
    }
  }
}
