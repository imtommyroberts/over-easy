import { clamp, mod, TAU } from '../../engine/math.ts';
import { CLEAR, Surface } from '../../engine/surface.ts';
import { art, bend, column, faded, ledge, stand, strand, stretch, turn } from '../art/art.ts';
import type { LedgeId, SpriteId } from '../art/art.ts';
import { drawGoose, GOOSE_X, GOOSE_Y } from '../art/birds.ts';
import { BEAT, flicker } from '../art/motion.ts';
import type { Plat } from '../level/types.ts';
import type { Sim } from '../sim.ts';
import { CRUMBLE } from '../tuning.ts';
import { drawFeather, drawSapling, drawShutter } from './hazards.ts';
import { COVER, looksOf } from './kit.ts';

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
      case 'hen': return this.hen(s, p, x, y, t);
      case 'washing': return this.washing(s, p, t);
      case 'wire': return this.wire(s, p);
      case 'nest': if (p.path) hangingNest(s, p, x, y); return;
      case 'bucket': return bucket(s, p, x, y);
      case 'pendulum': return pendulum(s, p, x, y);
      case 'gear': return gear(s, x, y, p.w, t);
      case 'step': return this.wheel(s, p, x, y);
      case 'kite': return kite(s, p, x, y, t);
      case 'basket': return basket(s, x, y, p.w);
      case 'balloon': return balloon(s, x, y, p.w, this.give(p, t));
      case 'goose': {
        const right = p.path?.kind === 'loop' && p.path.speed > 0;
        const g = drawGoose(t + p.x * 0.01);
        s.blit(g, right ? x + p.w / 2 - GOOSE_X : x + p.w / 2 - (g.w - GOOSE_X), y - GOOSE_Y, { flip: !right });
        return;
      }
    }
  }

  /** She snores, until somebody lands on her. Then she is up for a bit. */
  private hen(s: Surface, p: Plat, x: number, y: number, t: number): void {
    const cx = x + p.w / 2;
    stand(s, 'The town/Hen/Perch', cx + 16, y + 38);
    const since = t - (this.struck.get(p.id) ?? -Infinity);
    if (since >= 0 && since < UP_FOR) {
      const give = this.give(p, t);
      return stretch(s, `The town/Hen/Awake ${flicker(t / 2) ? 1 : 2}`, cx, y + 33, give * 6, -give * 7);
    }
    // Breathing, slowly.
    stand(s, `The town/Hen/Asleep ${mod(t, BEAT * 8) < BEAT * 4 ? 1 : 2}`, cx, y + 33);
    for (const at of [0, 0.5]) {
      const u = mod(t / 3 + at, 1);
      if (u < 0.8) stand(s, 'The town/Hen/Snore', cx - 20 - u * 10 + Math.sin(u * 9) * 2, y + 2 - u * 22);
    }
  }

  /** A step on the great wheel. The first of them brings the wheel. */
  private wheel(s: Surface, p: Plat, x: number, y: number): void {
    if (p.path?.kind !== 'round') return;
    const { period, phase } = p.path;
    if (phase === 0) turn(s, 'The town/Great wheel/Rim', p.x + p.w / 2, p.y + 2, (TAU * this.sim.t) / period);
    ledge(s, 'The town/Gear/Step', x, y, p.w);
  }

  private brittle(s: Surface, p: Plat, t: number): void {
    const { sim } = this;
    const wear = sim.wear[p.id]!;
    const gone = sim.gone[p.id] === 1;
    const m = this.made(p, p.w + 32, 64, 16 - p.x, 32 - p.y, (a) => ledge(a, BRITTLE[p.look]!, p.x, p.y, p.w, p.look === 'twig' && p.side === 'r'));
    // Growing back: fades in as dots so you can see it coming.
    const present = gone ? clamp(1 - wear / 0.7, 0, 0.85) : 1;
    if (present <= 0) return;
    const shake = !gone && wear > 0 ? Math.round(Math.sin(t * 70) * (1.6 - wear / CRUMBLE.hold)) : 0;
    const drop = !gone && wear > 0 && wear < 0.16 ? 1 : 0;
    faded(s, m.art, p.x - 16 + shake, p.y - 32 + drop - (p.look === 'wisp' ? COVER : 0), present);
  }

  private washing(s: Surface, p: Plat, t: number): void {
    const rng = looksOf(p, 53);
    const span = p.w - 26;
    for (let i = 14; i < p.w - 12; i += rng.int(15, 24)) {
      const x = p.x + 14 + mod(i - 14 + p.run * this.sim.t, span);
      const y = Math.round(this.sim.topAt(p, x)) + 2;
      const swing = Math.sin(t * 1.7 + i * 0.4) * 1.2;
      garment(s, rng.int(0, 4), x, y, swing);
    }
    this.strung(s, p, 'The town/Washing line/Rope');
    if (p.run) this.pulleys(s, p);
  }

  private wire(s: Surface, p: Plat): void {
    this.strung(s, p, 'The town/Wire/Cable');
    if (p.run) this.pulleys(s, p);
  }

  /** A line laid end to end along the sag, moving along if it runs. */
  private strung(s: Surface, p: Plat, id: 'The town/Washing line/Rope' | 'The town/Wire/Cable'): void {
    const a = art(id);
    for (let i = 0; i < p.w; i++) {
      const y = Math.round(this.sim.topAt(p, p.x + i + 0.5));
      const from = Math.floor(mod(i - p.run * this.sim.t, a.w));
      for (let j = 0; j < a.h; j++) {
        const c = a.data[j * a.w + from]!;
        if (c !== CLEAR) s.set(p.x + i, y + j, c);
      }
    }
  }

  /** The wheels at either end of a line that runs, and bright pegs going the way it goes. */
  private pulleys(s: Surface, p: Plat): void {
    for (const x of [p.x, p.x + p.w]) turn(s, 'The town/Washing line/Wheel', x, p.y + 3, (p.run * this.sim.t) / 5);
    for (let i = 0; i < p.w - 14; i += 21) {
      const x = p.x + 7 + mod(i + p.run * this.sim.t, p.w - 14);
      stand(s, 'The town/Washing line/Peg', x + 0.5, Math.round(this.sim.topAt(p, x)) + 4, { flip: p.run < 0 });
    }
  }
}

/** Seconds the hen stays awake. */
const UP_FOR = 4;

const BRITTLE: Record<string, LedgeId> = {
  twig: 'The woods/Twig/Crumbling', tile: 'The town/Roof tiles/Crumbling', plank: 'The town/Plank/Crumbling', wisp: 'The sky/Thin cloud/Crumbling',
};

/** The drawing made for a platform `w` wide, or the nearest there is, and how much wider it has to be. */
function sized(w: number, sizes: readonly (readonly [number, SpriteId])[]): { id: SpriteId; wider: number } {
  const [own, id] = sizes.reduce((a, b) => (Math.abs(b[0] - w) < Math.abs(a[0] - w) ? b : a));
  return { id, wider: w - own };
}

const CAPS = [[24, 'The woods/Mushroom/Small'], [26, 'The woods/Mushroom/Medium'], [30, 'The woods/Mushroom/Large']] as const;

function cap(s: Surface, x: number, y: number, w: number, give: number): void {
  const { id, wider } = sized(w, CAPS);
  stretch(s, id, x + w / 2, y + 11, wider + give * 4, -give * 3);
}

const AWNINGS = [[34, 'The town/Awning/Small'], [44, 'The town/Awning/Medium'], [56, 'The town/Awning/Large']] as const;

function awning(s: Surface, x: number, y: number, w: number, give: number): void {
  const { id, wider } = sized(w, AWNINGS);
  if (wider) return stretch(s, id, x + w / 2, y + 12, wider, -give * 5);
  bend(s, id, x + w / 2, y + 12, (u) => ({ x: 0, y: Math.sin(u * Math.PI) * give * 5 }));
}

const GARMENTS = [['The town/Washing/Shirt', 0, 10], ['The town/Washing/Socks', 0.5, 7], ['The town/Washing/Scarf', 0, 13], ['The town/Washing/Sheet', 0, 11]] as const;

function garment(s: Surface, kind: number, x: number, y: number, swing: number): void {
  const [id, dx, drop] = GARMENTS[Math.min(kind, 3)]!;
  bend(s, id, x + dx, y + drop, (_u, v) => ({ x: v > 0.5 ? swing : 0, y: 0 }));
}

function hangingNest(s: Surface, p: Plat, x: number, y: number): void {
  const home = p.x + p.w / 2;
  strand(s, 'The woods/Nest/Rope', home, y - 72, x + 2, y);
  strand(s, 'The woods/Nest/Rope', home, y - 72, x + p.w - 3, y);
  stand(s, 'The woods/Nest/Hanging', x + p.w / 2, y + 11);
}

function bucket(s: Surface, p: Plat, x: number, y: number): void {
  const cx = x + p.w / 2;
  if (p.path?.kind === 'lift') column(s, 'The town/Bucket/Rope', cx + 0.5, p.y - p.path.rise - 42, y - 14);
  stand(s, 'The town/Bucket/On its rope', cx, y + 14);
}

function pendulum(s: Surface, p: Plat, x: number, y: number): void {
  const cx = x + p.w / 2;
  const home = p.x + p.w / 2;
  strand(s, 'The town/Pendulum/Rod', home + 1, y - 96, cx + 1, y);
  stand(s, 'The town/Pendulum/Bob', cx, y + 22);
}

function gear(s: Surface, x: number, y: number, w: number, t: number): void {
  turn(s, 'The town/Gear/Wheel', x + w / 2, y + 16, t * 1.1);
  ledge(s, 'The town/Gear/Step', x, y, w);
}

function kite(s: Surface, p: Plat, x: number, y: number, t: number): void {
  const w = p.w;
  const cx = x + w / 2;
  // The string wanders off to whoever is holding it.
  const string = art('The sky/Kite/String');
  for (let i = 0; i < 90; i++) {
    const nx = cx + Math.sin(i * 0.03 + t * 0.9) * i * 0.12 - i * 0.12;
    for (let k = 0; k < string.w; k++) {
      const c = string.data[(i % string.h) * string.w + k]!;
      if (c !== CLEAR) s.set(Math.round(nx) + k, y + 19 + i, c);
    }
  }
  stretch(s, 'The sky/Kite/Flying', cx, y + 19, w - 26, 0);
}

function basket(s: Surface, x: number, y: number, w: number): void {
  stand(s, 'The sky/Balloon/Basket', x + w / 2, y + 14);
}

function balloon(s: Surface, x: number, y: number, w: number, give: number): void {
  const cx = x + w / 2;
  const squash = give * 4;
  const ry = 38;
  const top = y + squash;
  const by = y + 110; // the basket hangs this far below, see the level
  for (const d of [-13, -5, 5, 12]) strand(s, 'The sky/Balloon/Rope', cx + d * 1.1, top + ry * 1.75, cx + d, by);
  stretch(s, 'The sky/Balloon/Envelope', cx, top + 79, squash, 0);
}
