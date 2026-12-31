import { drawText } from '../../engine/font.ts';
import { Rng } from '../../engine/math.ts';
import { BLACK, DIM, FAR, FILL, GLOW, LINE, MID, SKY, YOLK } from '../../engine/palette.ts';
import { Surface } from '../../engine/surface.ts';
import type { Level, Plat, Section } from '../level/types.ts';
import { dither, foliage, grain, plank, strut, within } from './kit.ts';

type Skin = 'board' | 'shingle' | 'brick' | 'plaster';

/** Wall textures, sparse enough that a wall still reads as a dark shape. */
function clad(s: Surface, rng: Rng, skin: Skin, x: number, y: number, w: number, h: number, c: number): void {
  if (skin === 'board') {
    for (let j = 5; j < h - 1; j += 6) for (let i = 0; i < w; ) {
      const len = rng.int(5, 20);
      if (rng.chance(0.62)) s.rect(x + i, y + j, Math.min(len, w - i), 1, c);
      i += len + rng.int(2, 8);
    }
  } else if (skin === 'shingle') {
    for (let j = 4; j < h - 3; j += 6) for (let i = (j / 6) % 2 < 1 ? 0 : 4; i < w - 5; i += 8) {
      if (!rng.chance(0.55)) continue;
      s.rect(x + i + 1, y + j + 2, 5, 1, c);
      s.set(x + i, y + j + 1, c);
      s.set(x + i + 6, y + j + 1, c);
    }
  } else if (skin === 'brick') {
    for (let j = 3; j < h - 3; j += 5) for (let i = (j / 5) % 2 < 1 ? 1 : 5; i < w - 6; i += 9) {
      if (!rng.chance(0.3)) continue;
      s.rect(x + i, y + j, 6, 1, c);
      if (rng.chance(0.5)) s.rect(x + i, y + j + 1, 1, 3, c);
    }
  }
}

/** A lit window. Some have somebody in them. */
export function litWindow(s: Surface, x: number, y: number, w: number, h: number, lit: boolean, frame: number = LINE): void {
  s.rect(x - 1, y - 1, w + 2, h + 2, frame);
  s.rect(x, y, w, h, lit ? YOLK : FILL);
  s.rect(x + Math.floor(w / 2), y, 1, h, frame);
  s.rect(x, y + Math.floor(h * 0.45), w, 1, frame);
}

/** The round front door of a birdhouse. */
export function hole(s: Surface, x: number, y: number, r: number, lit: boolean, ring: number = LINE): void {
  s.disc(x, y, r + 1.5, ring);
  s.disc(x, y, r, lit ? YOLK : FILL);
}

/** Head and shoulders of somebody at home, for windows and holes. */
function resident(s: Surface, x: number, y: number, dir: number): void {
  s.disc(x, y, 2.6, BLACK);
  s.rect(x - 3, y + 2, 6, 4, BLACK);
  s.rect(dir > 0 ? x + 2 : x - 4, y, 2, 1, BLACK);
}

/** Rows of roofs in the distance, and the sky above them. */
export function paintFarTown(far: Surface, near: Surface, f0: number, f1: number, n0: number, n1: number): void {
  const rng = new Rng(12);
  for (let i = 0; i < 150; i++) {
    const x = rng.int(0, far.w);
    const y = rng.int(f0 + 140, f1);
    far.set(x, y, rng.chance(0.3) ? LINE : DIM);
    if (rng.chance(0.06)) {
      far.rect(x - 1, y, 3, 1, DIM);
      far.rect(x, y - 1, 1, 3, DIM);
      far.set(x, y, LINE);
    }
  }
  const mx = 362;
  const my = Math.round(f0 + (f1 - f0) * 0.46);
  far.disc(mx, my, 34, FAR);
  far.disc(mx, my, 28, MID);
  far.disc(mx, my, 22, GLOW);
  far.disc(mx - 7, my - 6, 4.5, DIM);
  far.disc(mx + 8, my + 4, 6, DIM);
  far.disc(mx - 4, my + 10, 3, DIM);

  // Tall thin houses, fewer of them the higher you look, until there is only sky.
  const n = 26;
  for (let i = 0; i < n; i++) {
    const x = Math.round(((i * 0.618034) % 1) * (near.w + 20)) - 20;
    const w = rng.int(24, 46);
    const top = Math.round(n0 + (n1 - n0) * (0.03 + 0.9 * (i / n) ** 0.8));
    const roof = Math.round(w * rng.pick([0.45, 0.6, 0.8]));
    for (let y = top; y < n1 + 110; y++) {
      const half = y < top + roof ? ((y - top) / roof) * (w / 2 + 4) + 1 : w / 2;
      near.rect(x + w / 2 - half - 1, y, half * 2 + 2, 1, SKY);
      near.rect(x + w / 2 - half, y, half * 2, 1, FAR);
    }
    if (rng.chance(0.6)) near.rect(x + w * 0.72, top + roof * 0.15, 5, roof * 0.6, FAR);
    near.rect(x - 4, top + roof, w + 8, 1, SKY);
    for (let y = top + roof + 10; y < n1 + 100; y += rng.int(18, 30)) {
      for (let wx = x + 6; wx < x + w - 7; wx += 11) if (rng.chance(0.55)) near.rect(wx, y, 4, 5, rng.chance(0.26) ? YOLK : SKY);
      if (rng.chance(0.2)) near.rect(x, y + 12, w, 1, SKY);
    }
  }
}

export function paintTownEdges(s: Surface, sec: Section, margin: number, field: number): void {
  const rng = new Rng(52);
  for (const right of [false, true]) {
    const x0 = right ? field : -margin;
    s.rect(x0, sec.top, margin, sec.floor - sec.top, FILL);
    const inX = (d: number, w: number): number => (right ? field + d : -d - w);
    let y = sec.floor;
    while (y > sec.top) {
      const h = Math.min(rng.int(96, 170), y - sec.top);
      const skin = rng.pick<Skin>(['board', 'shingle', 'brick', 'board', 'plaster']);
      clad(s, rng, skin, right ? x0 + 2 : x0, y - h + 6, margin - 2, h - 8, MID);
      for (let k = 0; k < 3; k++) {
        const d = 9 + k * 44 + rng.int(0, 8);
        for (let wy = y - h + 22; wy < y - 26; wy += rng.int(40, 58)) {
          if (rng.chance(0.16)) continue;
          const lit = rng.chance(0.62);
          if (rng.chance(0.4)) {
            const cx = inX(d, 14) + 7;
            hole(s, cx, wy + 8, 6, lit);
            if (lit && rng.chance(0.6)) resident(s, cx, wy + 8, right ? -1 : 1);
            s.rect(cx - 1, wy + 17, 2, 3, LINE);
          } else {
            const wx = inX(d, 11);
            litWindow(s, wx, wy, 11, 15, lit);
            if (lit && rng.chance(0.4)) resident(s, wx + 5, wy + 8, right ? -1 : 1);
            s.rect(wx - 3, wy + 17, 17, 2, LINE);
          }
        }
      }
      // Eaves between one house and the next.
      s.rect(x0, y - h, margin, 1, LINE);
      s.rect(x0, y - h + 3, margin, 1, DIM);
      for (let i = 2; i < margin; i += 6) s.rect(x0 + i, y - h + 1, 2, 2, DIM);
      y -= h;
    }
    s.rect(right ? field : -1, sec.top, 1, sec.floor - sec.top, LINE);
  }
}

export function paintBoardwalk(s: Surface, front: Surface, sec: Section, margin: number, field: number): void {
  const rng = new Rng(61);
  const y = sec.floor;
  s.rect(-margin, y, field + margin * 2, 9, FILL);
  s.rect(-margin, y, field + margin * 2, 2, LINE);
  s.rect(-margin, y + 8, field + margin * 2, 1, LINE);
  for (let x = -margin + 6; x < field + margin; x += rng.int(12, 19)) s.rect(x, y + 2, 1, 6, DIM);
  for (let x = -margin + 20; x < field + margin; x += 46) {
    s.rect(x, y + 9, 5, 9, FILL);
    s.frame(x, y + 8, 5, 10, LINE);
  }
  // The forest poking through the planks.
  for (let x = -margin; x < field + margin; x += rng.int(18, 50)) foliage(rng.chance(0.5) ? front : s, rng, x, y - 1, 4, 3, [LINE, DIM]);

  // Name board, strung over the square.
  const bx = 92;
  const by = y - 108;
  s.line(76, by - 14, bx + 6, by, DIM);
  s.line(196, by - 18, bx + 76, by, DIM);
  s.rect(bx, by, 82, 15, FILL);
  s.frame(bx, by, 82, 15, DIM);
  drawText(s, 'UPPER PERCHING', bx + 41, by + 4, LINE, { align: 'center' });
}

/** Houses further up the hill. Each one's ridge is a platform; the rest is only backdrop. */
export function paintHillHouse(s: Surface, p: Plat): void {
  const rng = new Rng(p.id * 131);
  const { x, y, w } = p;
  const cx = x + w / 2;
  const pitch = 13;
  const body = w + 22;
  const deep = rng.int(76, 104);
  for (let j = 0; j < pitch; j++) {
    const half = w / 2 + (j / pitch) * 15;
    s.rect(cx - half, y + 3 + j, half * 2, 1, MID);
    if (j % 4 === 3) for (let i = -half + 2; i < half - 3; i += 6) s.rect(cx + i, y + 3 + j, 4, 1, DIM);
  }
  for (let j = 0; j < deep; j++) {
    // Dissolve into the dark at the bottom, in ordered dots rather than a gradient.
    const left = (deep - j) / 32;
    for (let i = 0; i < body; i++) {
      if (left < 1 && !dither(i, j, left)) continue;
      s.set(cx - body / 2 + i, y + 3 + pitch + j, MID);
    }
  }
  s.rect(cx - body / 2 - 3, y + 3 + pitch, body + 6, 1, DIM);
  within(s, MID, (t) => clad(t, rng, rng.pick<Skin>(['board', 'brick']), cx - body / 2, y + 20, body, deep - 30, FAR), cx - body / 2, y + 20, body, deep - 30);
  const wy = y + pitch + 13;
  if (rng.chance(0.5)) hole(s, cx, wy + 6, 6, true, DIM);
  else for (const i of [-12, 4]) litWindow(s, cx + i, wy, 8, 11, rng.chance(0.75), DIM);
  litWindow(s, cx - 4, wy + 28, 8, 11, rng.chance(0.4), DIM);
  if (rng.chance(0.6)) {
    const side = rng.pick([-1, 1]);
    s.rect(cx + side * (w / 2 + 3) - 3, y - 7, 7, 14, MID);
    s.rect(cx + side * (w / 2 + 3) - 4, y - 8, 9, 2, DIM);
  }
}

export function paintRidge(s: Surface, p: Plat): void {
  const { x, y, w } = p;
  s.rect(x, y, w, 4, FILL);
  s.frame(x, y, w, 4, LINE);
  s.rect(x, y + 1, w, 1, LINE);
  for (let i = 5; i < w - 2; i += 6) s.set(x + i, y + 2, LINE);
  s.rect(x - 1, y + 1, 1, 3, LINE);
  s.rect(x + w, y + 1, 1, 3, LINE);
}

/** A free-standing birdhouse, solid enough to kick off. */
export function paintHouse(s: Surface, p: Plat, ground: number): void {
  const rng = new Rng(p.id * 17);
  const { x, y, w, h } = p;
  const cx = x + w / 2;
  s.rect(cx - 3, y + h, 6, ground - y - h, FILL);
  s.rect(cx - 3, y + h, 1, ground - y - h, DIM);
  s.rect(cx + 2, y + h, 1, ground - y - h, DIM);
  s.rect(x, y, w, h, FILL);
  const storeys = Math.round(h / 72);
  for (let i = 0; i < storeys; i++) {
    const top = y + Math.round((h / storeys) * i);
    const tall = Math.round(h / storeys);
    clad(s, rng, i % 2 ? 'shingle' : 'board', x + 3, top + 6, w - 6, tall - 8, DIM);
    s.rect(cx - 13, top + 14, 26, 30, FILL);
    hole(s, cx, top + 27, 9, true);
    resident(s, cx + rng.pick([-2, 2]), top + 29, rng.pick([-1, 1]));
    s.rect(cx - 1, top + 40, 3, 5, LINE);
    s.rect(cx - 3, top + 45, 7, 1, LINE);
    if (i > 0) {
      s.rect(x, top, w, 1, LINE);
      s.rect(x, top + 3, w, 1, DIM);
    }
  }
  s.frame(x, y, w, h, LINE);
  // Flat lid with a lip, so there is no doubt it can be stood on.
  s.rect(x - 3, y, w + 6, 5, FILL);
  s.frame(x - 3, y, w + 6, 5, LINE);
  s.rect(x - 3, y + 1, w + 6, 1, LINE);
}

export function paintPeg(s: Surface, p: Plat): void {
  const { x, y, w } = p;
  s.rect(x, y, w, 4, FILL);
  s.rect(x, y, w, 2, LINE);
  s.rect(x, y + 3, w - 1, 1, LINE);
  s.rect(x + w - 1, y, 1, 3, LINE);
}

export function paintSill(s: Surface, front: Surface, p: Plat): void {
  const { x, y, w } = p;
  const rng = new Rng(p.id * 91);
  const wall = p.side === 'l' ? x : x + w;
  const away = p.side === 'l' ? 1 : -1;
  s.rect(x, y, w, 4, FILL);
  s.frame(x, y, w, 4, LINE);
  s.rect(x, y + 1, w, 1, LINE);
  strut(s, wall + away * 1, y + 12, away * 8, -8);
  strut(s, wall + away * 1, y + 13, away * 9, -9);
  // A pot of something, tucked against the wall and out of the way.
  if (rng.chance(0.7)) {
    const px = wall + away * 5;
    front.rect(px - 3, y - 4, 6, 4, LINE);
    front.rect(px - 2, y - 3, 4, 3, FILL);
    s.rect(px, y - 9, 1, 5, LINE);
    s.set(px - 2, y - 7, LINE);
    s.set(px + 2, y - 8, LINE);
    s.rect(px - 1, y - 11, 3, 2, YOLK);
  }
}

export function paintBalcony(s: Surface, p: Plat): void {
  const { x, y, w } = p;
  const wall = p.side === 'l' ? x : x + w;
  const away = p.side === 'l' ? 1 : -1;
  // Railing behind you, not in front.
  s.rect(x, y - 12, w, 1, DIM);
  for (let i = 1; i < w; i += 5) s.rect(x + i, y - 12, 1, 12, DIM);
  const end = p.side === 'l' ? x + w - 1 : x;
  s.rect(end, y - 14, 1, 14, DIM);
  plank(s, x, y, w, 6, 9);
  s.rect(x, y + 1, w, 1, LINE);
  for (const d of [0, 16]) {
    if (d > w - 14) continue;
    strut(s, wall + away * 1, y + 18 - d * 0.3, away * (12 + d * 0.4), -(12 - d * 0.3));
  }
}

export function paintLamp(s: Surface, p: Plat, foot: number): void {
  const { x, y, w } = p;
  const cx = x + w / 2;
  s.rect(cx - 1, y + 14, 2, foot - y - 14, DIM);
  s.rect(cx - 3, foot - 4, 6, 4, DIM);
  s.rect(x, y, w, 3, LINE);
  s.rect(cx - 1, y + 3, 2, 1, LINE);
  s.poly([cx - 6, y + 4, cx + 6, y + 4, cx + 4, y + 14, cx - 4, y + 14], LINE);
  s.poly([cx - 5, y + 5, cx + 5, y + 5, cx + 3, y + 13, cx - 3, y + 13], YOLK);
  s.rect(cx, y + 5, 1, 8, LINE);
}

export function paintCrate(s: Surface, p: Plat): void {
  const { x, y, w, h } = p;
  s.rect(x, y, w, h, FILL);
  s.line(x + 2, y + 3, x + w - 3, y + h - 3, DIM);
  s.line(x + w - 3, y + 3, x + 2, y + h - 3, DIM);
  s.frame(x, y, w, h, LINE);
  s.frame(x + 2, y + 3, w - 4, h - 5, LINE);
  s.rect(x, y + 1, w, 1, LINE);
}

/** Trestle and goods under the big awning on the square. */
export function paintStall(s: Surface, awning: Plat, ground: number): void {
  const { x, y, w } = awning;
  s.rect(x + 3, y + 8, 2, ground - y - 8, LINE);
  s.rect(x + w - 5, y + 8, 2, ground - y - 8, LINE);
  const ty = ground - 15;
  s.rect(x + 1, ty, w - 2, 15, FILL);
  s.frame(x + 1, ty, w - 2, 15, DIM);
  s.rect(x - 1, ty, w + 2, 2, DIM);
  drawText(s, 'SEEDS', x + w / 2, ty + 5, LINE, { align: 'center' });
  for (let i = 0; i < 3; i++) {
    const bx = x + 13 + i * 15;
    s.ellipse(bx, ty - 1, 5, 4, DIM);
    s.rect(bx - 5, ty - 2, 10, 2, DIM);
    s.set(bx - 2, ty - 4, YOLK);
    s.set(bx + 1, ty - 5, YOLK);
    s.set(bx + 3, ty - 4, YOLK);
  }
}

export function paintBridge(s: Surface, p: Plat): void {
  const { x, y, w } = p;
  s.line(x + 6, y + 5, x + 18, y + 17, DIM);
  s.line(x + w - 7, y + 5, x + w - 19, y + 17, DIM);
  s.rect(x + 14, y + 17, w - 28, 1, DIM);
  plank(s, x, y, w, 6, 8);
  s.rect(x, y + 1, w, 1, LINE);
}

/** A shop sign doing an extra job. `post` is where its pole stands, or null to hang it off the wall. */
export function paintSign(s: Surface, p: Plat, post: number | null): void {
  const { x, y, w } = p;
  const cx = x + w / 2;
  if (post !== null) {
    s.rect(cx - 1, y + 18, 2, post - y - 18, DIM);
  } else {
    s.rect(x + w, y + 1, 320 - x - w, 2, DIM);
    strut(s, 319, y + 14, -12, -12, DIM);
  }
  s.rect(x, y, w, 3, LINE);
  s.rect(x + 1, y + 5, w - 2, 14, FILL);
  s.frame(x + 1, y + 5, w - 2, 14, LINE);
  s.rect(x + 4, y + 3, 1, 2, LINE);
  s.rect(x + w - 5, y + 3, 1, 2, LINE);
  const kind = p.id % 3;
  if (kind === 0) {
    // Worms.
    s.line(cx - 7, y + 13, cx - 4, y + 10, LINE);
    s.line(cx - 4, y + 10, cx, y + 14, LINE);
    s.line(cx, y + 14, cx + 4, y + 10, LINE);
    s.line(cx + 4, y + 10, cx + 7, y + 12, LINE);
  } else if (kind === 1) {
    // Loaves.
    s.ellipse(cx, y + 12, 7, 4, YOLK);
    for (const i of [-3, 0, 3]) s.line(cx + i - 1, y + 13, cx + i + 1, y + 10, FILL);
  } else {
    // Hats.
    s.rect(cx - 7, y + 14, 14, 2, LINE);
    s.rect(cx - 4, y + 8, 8, 6, LINE);
    s.rect(cx - 4, y + 12, 8, 1, YOLK);
  }
}

/** The bell tower: two brick walls with the works of a clock in between. */
export function paintTower(s: Surface, walls: readonly Plat[], sec: Section): void {
  const rng = new Rng(88);
  const l = walls.find((p) => p.side === 'l')!;
  const r = walls.find((p) => p.side === 'r')!;
  const x0 = l.x + l.w;
  const x1 = r.x;
  const cx = (l.x + r.x + r.w) / 2;
  const top = l.y;
  const base = l.y + l.h;
  // Spire first: it is behind everything, and its tip is the weathervane at the next checkpoint.
  const eave = top - 34;
  const tip = sec.top + 14;
  for (let y = tip; y < eave; y++) {
    const half = 3 + ((y - tip) / (eave - tip)) * 62;
    s.rect(cx - half, y, half * 2, 1, MID);
    if ((y - tip) % 9 === 8) for (let i = -half + 3; i < half - 5; i += 9) s.rect(cx + i + ((y - tip) % 2) * 4, y, 6, 1, DIM);
  }
  s.rect(l.x - 5, eave, r.x + r.w - l.x + 10, 4, MID);
  s.rect(l.x - 5, eave, r.x + r.w - l.x + 10, 1, DIM);
  for (const x of [l.x + 2, x1 + 1]) {
    s.rect(x, eave + 4, 11, top - eave - 4, MID);
    s.rect(x, eave + 4, 1, top - eave - 4, DIM);
    s.rect(x + 10, eave + 4, 1, top - eave - 4, DIM);
  }
  s.rect(x0, top, x1 - x0, base - top, MID);
  within(s, MID, (t) => clad(t, rng, 'brick', x0, top, x1 - x0, base - top, FAR), x0, top, x1 - x0, base - top);
  // Clock face, seen from behind. The hands are drawn live.
  const cy = CLOCK_FACE.y(sec);
  s.disc(cx, cy, 37, DIM);
  s.disc(cx, cy, 35, FAR);
  s.disc(cx, cy, 33, SKY);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const d = i % 3 ? 29 : 27;
    s.rect(cx + Math.sin(a) * d - 1, cy - Math.cos(a) * d - 1, i % 3 ? 2 : 3, i % 3 ? 2 : 3, DIM);
  }
  for (const p of [l, r]) {
    s.rect(p.x, p.y, p.w, p.h, FILL);
    clad(s, rng, 'brick', p.x, p.y, p.w, p.h, DIM);
    s.rect(p.x, p.y, 1, p.h, LINE);
    s.rect(p.x + p.w - 1, p.y, 1, p.h, LINE);
    s.rect(p.x, p.y + p.h - 1, p.w, 1, LINE);
    s.rect(p.x - 2, p.y, p.w + 4, 4, FILL);
    s.frame(p.x - 2, p.y, p.w + 4, 4, LINE);
    s.rect(p.x - 2, p.y + 1, p.w + 4, 1, LINE);
  }
}

export const CLOCK_FACE = { x: 160, y: (sec: Section): number => sec.floor - 1654 };

export function paintBeam(s: Surface, p: Plat): void {
  const { x, y, w } = p;
  const wall = p.side === 'l' ? x : x + w;
  const away = p.side === 'l' ? 1 : -1;
  s.rect(x, y, w, 6, FILL);
  grain(s, new Rng(p.id), x, y + 1, w, 5, DIM, 0.7, false);
  s.frame(x, y, w, 6, LINE);
  s.rect(x, y + 1, w, 1, LINE);
  strut(s, wall, y + 15, away * 9, -9);
}

/** Post the washing line or wire is tied to. */
export function paintLinePosts(s: Surface, p: Plat, wire: boolean): void {
  for (const x of [p.x, p.x + p.w - 1]) {
    s.rect(x, p.y - (wire ? 12 : 5), 1, wire ? 44 : 30, DIM);
    s.rect(x + 1, p.y - (wire ? 12 : 5), 1, wire ? 44 : 30, DIM);
    if (wire) {
      s.rect(x - 5, p.y - 9, 12, 1, DIM);
      s.rect(x - 5, p.y - 11, 1, 2, DIM);
      s.rect(x + 6, p.y - 11, 1, 2, DIM);
    } else s.rect(x - 1, p.y - 6, 4, 2, DIM);
  }
}

export function paintPulley(s: Surface, p: Plat): void {
  if (p.path?.kind !== 'lift') return;
  const cx = p.x + p.w / 2;
  const y = p.y - p.path.rise - 46;
  s.rect(cx - 16, y - 6, 32, 3, DIM);
  s.disc(cx, y, 5, DIM);
  s.disc(cx, y, 3, SKY);
  s.set(cx, y, DIM);
}

/** Everything in the town that stands still, back to front. */
export function paintTown(s: Surface, front: Surface, level: Level, sec: Section, margin: number, field: number): void {
  const all = level.plats.filter((p) => p.section === 1);
  const of = (look: string): Plat[] => all.filter((p) => p.look === look);
  /** The next thing down from here, for poles to stand on. */
  const footing = (x: number, y: number): number => {
    let best = sec.floor;
    for (const p of all) if (!p.path && p.kind === 'still' && p.look !== 'edge' && p.look !== 'floor' && x > p.x + 2 && x < p.x + p.w - 2 && p.y > y + 24 && p.y < best) best = p.y;
    return best;
  };
  for (const p of [...of('roof')].sort((a, b) => a.y - b.y)) paintHillHouse(s, p);
  paintTownEdges(s, sec, margin, field);
  paintTower(s, of('tower'), sec);
  for (const p of of('house')) paintHouse(s, p, sec.floor);
  for (const p of of('washing')) paintLinePosts(s, p, false);
  for (const p of of('wire')) paintLinePosts(s, p, true);
  for (const p of of('lamp')) paintLamp(s, p, footing(p.x + p.w / 2, p.y));
  for (const p of of('sign')) paintSign(s, p, p.x + p.w > 280 ? null : footing(p.x + p.w / 2, p.y));
  for (const p of of('bucket')) paintPulley(s, p);
  paintBoardwalk(s, front, sec, margin, field);
  paintStall(s, of('awning')[0]!, sec.floor);
  for (const p of of('awning').slice(1)) {
    strut(s, p.x + 2, p.y + 8, -12, 12, DIM);
    strut(s, p.x + p.w - 3, p.y + 8, -(p.w + 8), 26, DIM);
  }
  for (const p of of('crate')) paintCrate(s, p);
  for (const p of of('roof')) paintRidge(s, p);
  for (const p of of('bridge')) paintBridge(s, p);
  for (const p of of('balcony')) paintBalcony(s, p);
  for (const p of of('sill')) paintSill(s, front, p);
  for (const p of of('peg')) paintPeg(s, p);
  for (const p of of('beam')) paintBeam(s, p);
}
