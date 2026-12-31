import { clamp, mod, Rng, TAU } from '../../engine/math.ts';
import { BLACK, DIM, FILL, LINE, WHITE, YOLK } from '../../engine/palette.ts';
import { CLEAR, inked, Surface } from '../../engine/surface.ts';
import { drawGoose, GOOSE_X, GOOSE_Y } from '../art/birds.ts';
import type { Plat } from '../level/types.ts';
import type { Sim } from '../sim.ts';
import { CRUMBLE } from '../tuning.ts';
import { drawFeather, drawSapling, drawShutter } from './hazards.ts';
import { cloudShape, dither, foliage, grain, leaf } from './kit.ts';

/** Everything that moves, sags, squashes or falls apart, drawn fresh each frame in world space. */
export class Props {
  private sim: Sim;
  private cache = new Map<number, { art: Surface; ox: number; oy: number }>();
  /** When each springy thing was last landed on. */
  readonly struck = new Map<number, number>();

  constructor(sim: Sim) {
    this.sim = sim;
  }

  private made(p: Plat, w: number, h: number, ox: number, oy: number, paint: (s: Surface) => void): { art: Surface; ox: number; oy: number } {
    let hit = this.cache.get(p.id);
    if (!hit) {
      hit = { art: new Surface(w, h).at(ox, oy), ox, oy };
      paint(hit.art);
      this.cache.set(p.id, hit);
    }
    return hit;
  }

  /** Squash of a springy thing: 1 at the moment of impact, ringing down to 0. */
  private give(p: Plat, t: number): number {
    const at = this.struck.get(p.id);
    if (at === undefined) return 0;
    const dt = t - at;
    if (dt < 0 || dt > 0.9) return 0;
    return Math.exp(-dt * 6) * Math.cos(dt * 26);
  }

  draw(s: Surface, p: Plat, t: number): void {
    const x = Math.round(this.sim.px[p.id]!);
    const y = Math.round(this.sim.py[p.id]!);
    switch (p.look) {
      case 'twig': case 'tile': case 'plank': case 'wisp': return this.brittle(s, p, t);
      case 'sapling': return drawSapling(s, p, (at) => this.sim.topAt(p, at));
      case 'shutter': return drawShutter(s, p, this.sim.t);
      case 'feather': return drawFeather(s, p, x, y, this.sim.t);
      case 'cap': return cap(s, x, y, p.w, this.give(p, t));
      case 'awning': return awning(s, x, y, p.w, this.give(p, t));
      case 'bell': return bell(s, x, y, p.w, this.give(p, t));
      case 'washing': return this.washing(s, p, t);
      case 'wire': return this.wire(s, p);
      case 'nest': if (p.path) hangingNest(s, p, x, y); return;
      case 'bucket': return bucket(s, p, x, y);
      case 'pendulum': return pendulum(s, p, x, y);
      case 'gear': return gear(s, x, y, p.w, t);
      case 'kite': return kite(s, p, x, y, t);
      case 'basket': return basket(s, x, y, p.w);
      case 'balloon': return balloon(s, x, y, p.w, this.give(p, t));
      case 'goose': {
        const right = p.path?.kind === 'loop' && p.path.speed > 0;
        const g = drawGoose(t * 9 + p.x * 0.7);
        s.blit(g, right ? x + p.w / 2 - GOOSE_X : x + p.w / 2 - (g.w - GOOSE_X), y - GOOSE_Y, { flip: !right });
        return;
      }
    }
  }

  private brittle(s: Surface, p: Plat, t: number): void {
    const { sim } = this;
    const wear = sim.wear[p.id]!;
    const gone = sim.gone[p.id] === 1;
    const m = this.made(p, p.w + 16, 34, 8 - p.x, 12 - p.y, (a) => brittleArt(a, p));
    // Growing back: fades in as dots so you can see it coming.
    const present = gone ? clamp(1 - wear / 0.7, 0, 0.85) : 1;
    if (present <= 0) return;
    const shake = !gone && wear > 0 ? Math.round(Math.sin(t * 70) * (1.6 - wear / CRUMBLE.hold)) : 0;
    const drop = !gone && wear > 0 && wear < 0.16 ? 1 : 0;
    if (present === 1) {
      s.blit(m.art, p.x - 8 + shake, p.y - 12 + drop);
      return;
    }
    for (let j = 0; j < m.art.h; j++) for (let i = 0; i < m.art.w; i++) {
      const c = m.art.data[j * m.art.w + i]!;
      if (c !== CLEAR && dither(i, j, present)) s.set(p.x - 8 + i, p.y - 12 + j, c);
    }
  }

  private washing(s: Surface, p: Plat, t: number): void {
    const rng = new Rng(p.id * 53);
    const span = p.w - 26;
    for (let i = 14; i < p.w - 12; i += rng.int(15, 24)) {
      const x = p.x + 14 + mod(i - 14 + p.run * this.sim.t, span);
      const y = Math.round(this.sim.topAt(p, x)) + 2;
      const swing = Math.sin(t * 1.7 + i * 0.4) * 1.2;
      garment(s, rng.int(0, 4), x, y, swing);
    }
    for (let i = 0; i < p.w; i++) {
      const y = Math.round(this.sim.topAt(p, p.x + i + 0.5));
      s.rect(p.x + i, y, 1, 2, LINE);
    }
    if (p.run) this.pulleys(s, p);
  }

  private wire(s: Surface, p: Plat): void {
    for (let i = 0; i < p.w; i++) {
      const y = Math.round(this.sim.topAt(p, p.x + i + 0.5));
      s.set(p.x + i, y, LINE);
      if (mod(i - p.run * this.sim.t, 9) < 2) s.set(p.x + i, y + 1, LINE);
    }
    if (p.run) this.pulleys(s, p);
  }

  /** The wheels at either end of a line that runs, and bright pegs going the way it goes. */
  private pulleys(s: Surface, p: Plat): void {
    const turn = (p.run * this.sim.t) / 5;
    for (const x of [p.x, p.x + p.w]) {
      s.disc(x, p.y + 3, 5, LINE);
      s.disc(x, p.y + 3, 4, YOLK);
      s.line(x - Math.cos(turn) * 3, p.y + 3 - Math.sin(turn) * 3, x + Math.cos(turn) * 3, p.y + 3 + Math.sin(turn) * 3, BLACK);
    }
    for (let i = 0; i < p.w - 14; i += 21) {
      const x = p.x + 7 + mod(i + p.run * this.sim.t, p.w - 14);
      s.rect(x, Math.round(this.sim.topAt(p, x)), 3, 2, YOLK);
    }
  }
}

function brittleArt(s: Surface, p: Plat): void {
  const rng = new Rng(p.id * 401);
  const { x, y, w } = p;
  if (p.look === 'twig') {
    const rooted = p.side === 'r' ? 1 : -1;
    for (let i = 0; i < w; i++) {
      if (i % 9 === 7) continue;
      s.rect(x + i, y, 1, 2, LINE);
      if ((rooted < 0 ? i : w - i) < w * 0.45) s.set(x + i, y + 2, LINE);
    }
    for (let i = 5; i < w - 3; i += rng.int(6, 9)) {
      leaf(s, x + i, y + 3, rng.pick([1, 2, 3]), rng.chance(0.6) ? LINE : DIM);
      if (rng.chance(0.5)) leaf(s, x + i + 2, y - 1, rng.pick([5, 6, 7]), DIM);
    }
    foliage(s, rng, rooted < 0 ? x + w - 1 : x + 1, y + 3, 4, 3, [LINE, DIM]);
  } else if (p.look === 'tile') {
    s.rect(x, y, w, 5, FILL);
    for (let i = 0; i < w; i++) if (i % 8 !== 6) s.rect(x + i, y, 1, 2, LINE);
    for (let i = 0; i < w - 3; i += 7) {
      const slip = rng.int(0, 2);
      s.rect(x + i, y + 2, 6, 4 + slip, FILL);
      s.rect(x + i, y + 2, 1, 3 + slip, LINE);
      s.rect(x + i + 5, y + 2, 1, 3 + slip, LINE);
      s.rect(x + i + 1, y + 5 + slip, 4, 1, LINE);
    }
  } else if (p.look === 'plank') {
    s.rect(x, y, w, 5, FILL);
    grain(s, rng, x, y, w, 5, DIM, 0.8, false);
    for (let i = 0; i < w; i++) {
      if (i % 10 !== 8) s.rect(x + i, y, 1, 2, LINE);
      if (i % 5 !== 3) s.set(x + i, y + 4, LINE);
    }
    const crack = rng.int(9, w - 9);
    s.line(x + crack, y, x + crack + 2, y + 4, LINE);
    s.set(x, y + 3, LINE);
    s.set(x + w - 1, y + 3, LINE);
  } else {
    // A cloud that is mostly not there.
    inked(s, x - 3, y - 5, w + 6, 24, (m) => cloudShape(m, rng, x, y, w, 7), DIM, LINE);
    for (let j = -6; j < 20; j++) for (let i = -4; i < w + 5; i++) {
      const c = s.get(x + i, y + j);
      if (c === DIM) s.set(x + i, y + j, dither(i, j, 0.5) ? FILL : CLEAR);
      else if (c === LINE && (i + j) % 3 === 0) s.set(x + i, y + j, CLEAR);
    }
  }
}

function cap(s: Surface, x: number, y: number, w: number, give: number): void {
  const cx = x + w / 2;
  const top = y + Math.round(give * 3);
  const half = w / 2 + give * 2;
  const deep = 8 - Math.round(give * 2);
  s.rect(cx - 3, top + deep, 6, y + 11 - top - deep, WHITE);
  s.rect(cx - 4, top + deep, 1, 2, BLACK);
  s.rect(cx + 3, top + deep, 1, 2, BLACK);
  for (let j = 0; j < deep; j++) {
    const k = Math.sqrt(1 - ((deep - j) / (deep + 0.6)) ** 2);
    s.rect(cx - half * k, top + j, half * 2 * k, 1, YOLK);
  }
  s.rect(cx - half + 1, top + deep, half * 2 - 2, 1, WHITE);
  s.ellipse(cx - half * 0.45, top + 4.5, 2.4, 1.6, WHITE);
  s.ellipse(cx + 2, top + 2.6, 2.6, 1.5, WHITE);
  s.ellipse(cx + half * 0.62, top + 5.6, 1.8, 1.3, WHITE);
}

function awning(s: Surface, x: number, y: number, w: number, give: number): void {
  const n = Math.round(w / 8);
  for (let i = 0; i < w; i++) {
    const u = i / (w - 1);
    const dip = Math.round(Math.sin(u * Math.PI) * give * 5);
    const stripe = Math.floor(u * n * 0.999);
    const v = (u * n) % 1;
    const scallop = Math.round(Math.sin(v * Math.PI) * 2.4);
    const flare = Math.abs(u - 0.5) > 0.47 ? 2 : 0;
    s.rect(x + i, y + dip + flare, 1, 9 - flare + scallop, stripe % 2 ? WHITE : YOLK);
    s.rect(x + i, y + dip + flare, 1, 2, stripe % 2 ? WHITE : YOLK);
    s.set(x + i, y + dip + 9 + scallop, BLACK);
    if (v < 0.13) s.rect(x + i, y + dip + 7, 1, 2, BLACK);
  }
  // The pole it hangs from.
  s.rect(x - 1, y + 2, 1, 6, LINE);
  s.rect(x + w, y + 2, 1, 6, LINE);
}

function bell(s: Surface, x: number, y: number, w: number, give: number): void {
  const cx = x + w / 2;
  const tilt = give * 5;
  s.rect(100, y + 6, 120, 3, DIM);
  s.rect(cx - 2 - tilt, y + 27, 4, 6, LINE);
  for (let j = 0; j < 28; j++) {
    const v = j / 27;
    const half = j < 6 ? w * 0.5 * Math.sqrt(1 - ((6 - j) / 6.6) ** 2) * 0.86 : w * (0.43 + 0.13 * Math.max(0, v - 0.62) * 2.6);
    const o = -tilt * v;
    s.rect(cx - half + o, y + j, half * 2, 1, BLACK);
    s.rect(cx - half + 1 + o, y + j, half * 2 - 2, 1, j === 21 || j === 22 ? BLACK : YOLK);
  }
  s.rect(cx - 11, y + 5, 2, 12, WHITE);
  s.rect(cx - 13, y + 1, 26, 1, WHITE);
}

function garment(s: Surface, kind: number, x: number, y: number, swing: number): void {
  const o = Math.round(swing);
  s.rect(x - 4, y - 1, 1, 2, LINE);
  s.rect(x + 3, y - 1, 1, 2, LINE);
  if (kind === 0) {
    // A shirt with room for wings.
    s.rect(x - 6, y, 12, 4, WHITE);
    s.rect(x - 4 + o, y + 4, 8, 6, WHITE);
    s.rect(x - 1, y, 2, 1, BLACK);
    s.rect(x + o, y + 3, 1, 1, BLACK);
    s.rect(x + o, y + 6, 1, 1, BLACK);
  } else if (kind === 1) {
    for (const d of [-4, 1]) {
      s.rect(x + d, y, 3, 6, WHITE);
      s.rect(x + d + o, y + 5, 4, 2, WHITE);
      s.rect(x + d, y + 1, 3, 1, YOLK);
    }
  } else if (kind === 2) {
    s.rect(x - 3, y, 5, 5, YOLK);
    s.rect(x - 3 + o, y + 5, 5, 6, YOLK);
    s.rect(x - 3 + o, y + 9, 5, 1, WHITE);
    s.rect(x - 3 + o, y + 11, 1, 2, YOLK);
    s.rect(x - 1 + o, y + 11, 1, 2, YOLK);
    s.rect(x + 1 + o, y + 11, 1, 2, YOLK);
  } else {
    s.rect(x - 7, y, 14, 7, WHITE);
    s.rect(x - 7 + o, y + 7, 14, 4, WHITE);
    for (let i = -5; i < 7; i += 4) s.rect(x + i + o, y + 8, 2, 1, BLACK);
  }
}

function hangingNest(s: Surface, p: Plat, x: number, y: number): void {
  const cx = x + p.w / 2;
  const home = p.x + p.w / 2;
  const rng = new Rng(p.id * 5);
  s.line(home, y - 72, x + 2, y, DIM);
  s.line(home, y - 72, x + p.w - 3, y, DIM);
  inked(s, x, y, p.w, 12, (m) => {
    for (let j = 0; j < 11; j++) {
      const half = (p.w / 2) * Math.sqrt(1 - (j / 11.5) ** 2);
      m.rect(cx - half, y + j, half * 2, 1, 0);
    }
  }, FILL, LINE, (t) => {
    for (let i = 0; i < 12; i++) {
      const tx = x + rng.range(2, p.w - 6);
      const ty = y + rng.range(2, 9);
      t.line(tx, ty, tx + rng.int(3, 6), ty + rng.int(-2, 2), rng.chance(0.4) ? LINE : DIM);
    }
  });
  s.rect(x, y, p.w, 2, LINE);
  for (const d of [3, 11, 20]) s.set(x + d, y - 1, LINE);
}

function bucket(s: Surface, p: Plat, x: number, y: number): void {
  const cx = x + p.w / 2;
  if (p.path?.kind === 'lift') s.rect(cx, p.y - p.path.rise - 42, 1, y - (p.y - p.path.rise - 42) - 14, DIM);
  s.line(x + 1, y, cx, y - 15, DIM);
  s.line(x + p.w - 2, y, cx, y - 15, DIM);
  inked(s, x, y, p.w, 15, (m) => {
    for (let j = 0; j < 14; j++) m.rect(x + j * 0.22, y + j, p.w - j * 0.44, 1, 0);
  }, FILL, LINE, (t) => {
    for (let i = 5; i < p.w - 3; i += 5) t.rect(x + i, y + 2, 1, 12, DIM);
  });
  s.rect(x, y + 1, p.w, 1, LINE);
  s.rect(x + 1, y + 9, p.w - 2, 1, LINE);
}

function pendulum(s: Surface, p: Plat, x: number, y: number): void {
  const cx = x + p.w / 2;
  const home = p.x + p.w / 2;
  s.line(home, y - 96, cx, y, DIM);
  s.line(home + 1, y - 96, cx + 1, y, DIM);
  s.disc(cx, y + 12, 10.5, LINE);
  s.disc(cx, y + 12, 9.5, YOLK);
  s.disc(cx, y + 12, 6, FILL);
  s.disc(cx, y + 12, 4.5, YOLK);
  s.rect(x, y, p.w, 4, FILL);
  s.frame(x, y, p.w, 4, LINE);
  s.rect(x, y + 1, p.w, 1, LINE);
}

function gear(s: Surface, x: number, y: number, w: number, t: number): void {
  const cx = x + w / 2;
  const cy = y + 16;
  const spin = t * 1.1;
  for (let i = 0; i < 9; i++) {
    const a = spin + (i / 9) * TAU;
    s.disc(cx + Math.cos(a) * 12, cy + Math.sin(a) * 12, 2.6, LINE);
  }
  s.disc(cx, cy, 11.5, LINE);
  s.disc(cx, cy, 10.5, FILL);
  for (let i = 0; i < 3; i++) {
    const a = spin + (i / 3) * Math.PI;
    s.line(cx + Math.cos(a) * 9, cy + Math.sin(a) * 9, cx - Math.cos(a) * 9, cy - Math.sin(a) * 9, DIM);
  }
  s.disc(cx, cy, 3.5, LINE);
  s.disc(cx, cy, 2, YOLK);
  s.rect(x, y, w, 4, FILL);
  s.frame(x, y, w, 4, LINE);
  s.rect(x, y + 1, w, 1, LINE);
}

function kite(s: Surface, p: Plat, x: number, y: number, t: number): void {
  const w = p.w;
  const cx = x + w / 2;
  // The string wanders off to whoever is holding it.
  let lx = cx;
  for (let i = 0; i < 90; i++) {
    const nx = cx + Math.sin(i * 0.03 + t * 0.9) * i * 0.12 - i * 0.12;
    if (i % 4 < 3) s.line(lx, y + 19 + i, nx, y + 20 + i, DIM);
    lx = nx;
  }
  for (const [oy, h] of [[0, 7], [12, 7]] as const) {
    for (let i = 0; i < w; i++) s.rect(x + i, y + oy, 1, h, Math.floor(i / 7) % 2 ? WHITE : YOLK);
    s.frame(x, y + oy, w, h, BLACK);
  }
  for (const i of [0, Math.round(w / 3), Math.round((w * 2) / 3) - 1, w - 1]) s.rect(x + i, y + 7, 1, 5, BLACK);
  s.rect(x, y, w, 2, LINE);
}

function basket(s: Surface, x: number, y: number, w: number): void {
  inked(s, x, y, w, 15, (m) => {
    m.rect(x, y, w, 12, 0);
    m.rect(x + 2, y + 12, w - 4, 2, 0);
  }, FILL, LINE, (t) => {
    for (let j = 3; j < 13; j += 3) for (let i = (j % 2) * 2 + 2; i < w - 3; i += 5) t.rect(x + i, y + j, 3, 1, LINE);
  });
  s.rect(x, y, w, 2, LINE);
}

function balloon(s: Surface, x: number, y: number, w: number, give: number): void {
  const cx = x + w / 2;
  const squash = give * 4;
  const ry = 38;
  const rx = 31 + squash * 0.5;
  const top = y + squash;
  const by = y + 110; // the basket hangs this far below, see the level
  for (const d of [-13, -5, 5, 12]) s.line(cx + d * 1.1, top + ry * 1.75, cx + d, by, LINE);
  for (let j = 0; j < ry * 2; j++) {
    const v = (j + 0.5) / (ry * 2);
    const flat = v < 0.5 ? 1 - (1 - v * 2) ** 2.6 : 1 - ((v - 0.5) * 2) ** 2.1 * 0.8;
    const half = rx * Math.sqrt(Math.max(0, flat));
    const yy = top + j;
    if (half < 1) continue;
    s.rect(cx - half - 1, yy, half * 2 + 2, 1, BLACK);
    if (j < 1) continue;
    for (let i = -Math.floor(half); i < half; i++) {
      const band = Math.floor((Math.asin(clamp(i / half, -1, 1)) / Math.PI + 0.5) * 7 * 0.999);
      s.set(cx + i, yy, band % 2 ? WHITE : YOLK);
    }
  }
  s.rect(cx - 15, top + ry * 2 - 1, 30, 4, BLACK);
  s.rect(cx - 14, top + ry * 2, 28, 2, WHITE);
}
