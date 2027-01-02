import { clamp, mod } from '../../engine/math.ts';
import { CLEAR, Surface } from '../../engine/surface.ts';
import { art, bend, column, faded, ledge, LEDGES, lengthened, outline, stand, strand, wheel } from '../art/art.ts';
import type { LedgeId, SpriteId } from '../art/art.ts';
import type { Plat } from '../level/types.ts';
import type { Sim } from '../sim.ts';
import { CRUMBLE } from '../tuning.ts';
import { drawFeather, drawSapling, drawShutter } from './hazards.ts';
import { style } from '../art/style.ts';
import { COVER, looksOf } from './kit.ts';

/** Everything that moves, sags, squashes or falls apart, drawn fresh each frame in world space. */
export class Props {
  private sim: Sim;
  /** The washing lines, from the lowest up. */
  private lines: readonly Plat[];
  private cache = new Map<number, { art: Surface; ox: number; oy: number }>();
  /** When each springy thing was last landed on. */
  readonly struck = new Map<number, number>();

  constructor(sim: Sim) {
    this.sim = sim;
    this.lines = sim.level.plats.filter((p) => p.look === 'washing').sort((a, b) => b.y - a.y);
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
      case 'twig': case 'tile': case 'wisp': return this.brittle(s, p, t);
      case 'sapling': return drawSapling(s, p, (at) => this.sim.topAt(p, at));
      case 'shutter': return drawShutter(s, p, this.sim.t);
      case 'feather': return drawFeather(s, p, x, y, this.sim.t);
      case 'cap': return awning(s, x, y, p.w, this.give(p, t));
      case 'awning': return awning(s, x, y, p.w, this.give(p, t));
      case 'washing': return this.washing(s, p, t);
      case 'wire': return this.wire(s, p);
      case 'nest': if (p.path) hangingNest(s, p, x, y); return;
      case 'bucket': return bucket(s, p, x, y);
      case 'kite': return ledge(s, 'The sky/Kite/Flying', x, y, p.w);
      case 'basket': return ledge(s, 'The town/Bucket/On its rope', x, y, p.w);
      case 'balloon': return awning(s, x, y, p.w, this.give(p, t));
      case 'leaf': {
        const right = p.path?.kind === 'loop' && p.path.speed > 0;
        return stand(s, 'The sky/Leaf/Blown', x + p.w / 2, y + 8, { flip: !right });
      }
    }
  }

  private brittle(s: Surface, p: Plat, t: number): void {
    const { sim } = this;
    const wear = sim.wear[p.id]!;
    const gone = sim.gone[p.id] === 1;
    const m = this.made(p, p.w + 32, 64, 16 - p.x, 32 - p.y, (a) => ledge(a, BRITTLE[p.look]!, p.x, p.y, p.w, p.look === 'twig' && p.side === 'r'));
    const up = p.look === 'wisp' ? COVER : 0;
    if (gone) outline(s, BRITTLE[p.look]!, p.x, p.y - up, p.w);
    // Growing back: fades in as dots so you can see it coming.
    const present = gone ? clamp(1 - wear / 0.7, 0, 0.85) : 1;
    if (present <= 0) return;
    const shake = !gone && wear > 0 ? Math.round(Math.sin(t * 70) * (1.6 - wear / CRUMBLE.hold)) : 0;
    const drop = !gone && wear > 0 && wear < 0.16 ? 1 : 0;
    faded(s, m.art, p.x - 16 + shake, p.y - 32 + drop - up, present);
  }

  private washing(s: Surface, p: Plat, t: number): void {
    const rng = looksOf(p, 53);
    const span = p.w - 26;
    // Somebody has been through your pillow and sorted it: one feather to a line, with half of the line to itself.
    const plume = PLUMES[this.lines.indexOf(p)];
    for (let i = 14; i < p.w - 12; i += plume ? span / 2 : rng.int(15, 24)) {
      const x = p.x + 14 + mod(i - 14 + p.run * this.sim.t, span);
      const y = Math.round(this.sim.topAt(p, x)) + 2;
      const swing = Math.sin(t * 1.7 + i * 0.4) * 1.2;
      garment(s, plume && i === 14 ? plume : GARMENTS[rng.int(0, 1)]!, x, y, swing);
    }
    this.strung(s, p);
    if (p.run) this.pulleys(s, p);
  }

  private wire(s: Surface, p: Plat): void {
    this.strung(s, p);
    if (p.run) this.pulleys(s, p);
  }

  /** A line laid end to end along the sag, moving along if it runs. */
  private strung(s: Surface, p: Plat): void {
    const a = art('The town/Washing line/Rope');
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
    for (const x of [p.x, p.x + p.w]) wheel(s, 'The town/Washing line/Wheel', x, p.y + 3, (p.run * this.sim.t) / 8);
    for (let i = 0; i < p.w - 14; i += 21) {
      const x = p.x + 7 + mod(i + p.run * this.sim.t, p.w - 14);
      stand(s, 'The town/Washing line/Way it runs', x, Math.round(this.sim.topAt(p, x)) + 5, { flip: p.run < 0 });
    }
  }
}

const BRITTLE: Record<string, LedgeId> = {
  twig: 'The tree/Twig/Crumbling', tile: 'The tree/Twig/Crumbling', wisp: 'The sky/Thin cloud/Crumbling',
};

function awning(s: Surface, x: number, y: number, w: number, give: number): void {
  const id = 'The town/Awning/Striped';
  const a = lengthened(art(id), w - LEDGES[id][0]);
  for (let i = 0; i < a.w; i++) for (let j = 0, sag = Math.round(Math.sin(((i + 0.5) / a.w) * Math.PI) * give * 5); j < a.h; j++) {
    const c = a.data[j * a.w + i]!;
    if (c !== CLEAR) s.set(x + i, y + j + sag, c);
  }
}

/** One to each line, starting with the lowest. */
const PLUMES: readonly SpriteId[] = ['The town/Feather/Turkey', 'The town/Feather/Wild duck', 'The town/Feather/Pigeon', 'The town/Feather/Moor-cock', 'The town/Feather/Lapwing'];
const GARMENTS: readonly SpriteId[] = ['The town/Washing/Shirt', 'The town/Washing/Sheet'];

function garment(s: Surface, id: SpriteId, x: number, y: number, swing: number): void {
  bend(s, id, x, y + art(id).h, (_u, v) => ({ x: v > 0.5 ? swing : 0, y: 0 }));
}

const ROPE = 'The tree/Rope/Hanging';

function hangingNest(s: Surface, p: Plat, x: number, y: number): void {
  const home = p.x + p.w / 2;
  // In 8-bit it hangs by the one flex.
  for (const to of style.bits === 8 ? [x + p.w / 2] : [x + 2, x + p.w - 3]) strand(s, ROPE, home, y - 72, to, y);
  ledge(s, 'The tree/Hanging nest/Swinging', x, y, p.w);
}

function bucket(s: Surface, p: Plat, x: number, y: number): void {
  if (p.path?.kind === 'lift') column(s, ROPE, x + p.w / 2 + 0.5, p.y - p.path.rise - 42, y - 11);
  ledge(s, 'The town/Bucket/On its rope', x, y, p.w);
}
