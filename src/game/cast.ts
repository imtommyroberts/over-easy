import { Rng } from '../engine/math.ts';
import { CLEAR } from '../engine/surface.ts';
import type { Surface } from '../engine/surface.ts';
import { stand } from './art/art.ts';
import { HATS, MAYOR, OWL, ROOSTER, SPARROW, WOODPECKER } from './art/birds.ts';
import type { Level } from './level/types.ts';
import type { Sim } from './sim.ts';
import type { Speaker, Voice } from './talk.ts';

export const VOICES = {
  owl: { pitch: 300, spread: 60, wave: 'triangle' },
  mayor: { pitch: 430, spread: 90, wave: 'triangle' },
  rooster: { pitch: 560, spread: 140, wave: 'square' },
  stork: { pitch: 240, spread: 40, wave: 'square' },
  small: { pitch: 980, spread: 320, wave: 'triangle' },
  goose: { pitch: 330, spread: 30, wave: 'sawtooth' },
} satisfies Record<string, Voice>;

interface Townsbird {
  x: number;
  y: number;
  /** Rides on this platform, if set; x/y are then relative to it. */
  on: number;
  face: number;
  hat: keyof typeof HATS | null;
  line: string;
  /** Seconds until it may speak again. */
  quiet: number;
}

interface Flitter {
  homeX: number;
  homeY: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  away: number;
  face: number;
  seed: number;
}

interface Eyes {
  x: number;
  y: number;
  seed: number;
  gap: number;
}

export interface Bark {
  text: string;
  voice: Voice;
  age: number;
  life: number;
  at: () => { x: number; y: number };
}

/** Everyone who lives here. */
export class Cast {
  owl: Speaker & { face: number };
  mayor: Speaker & { face: number };
  rooster: Speaker & { face: number };
  crowing = 0;
  barks: Bark[] = [];
  private town: Townsbird[] = [];
  private flock: Flitter[] = [];
  private eyes: Eyes[] = [];
  private pecker: { x: number; y: number };
  private sim: Sim;
  /** Set when a timid bird takes off, so the game can make a noise about it. */
  onFlutter: (x: number, y: number) => void = () => {};
  onKnock: (x: number, y: number) => void = () => {};
  private knock = 0;

  constructor(level: Level, sim: Sim) {
    this.sim = sim;
    const [s1, s2, s3] = level.sections;
    const y1 = s1!.floor;
    const y2 = s2!.floor;
    const y3 = s3!.floor;
    this.owl = { x: 112, y: y1 - 10, face: 1, voice: VOICES.owl };
    this.mayor = { x: 112, y: y2, face: 1, voice: VOICES.mayor };
    this.rooster = { x: 160, y: y3 - 25, face: 1, voice: VOICES.rooster };
    this.pecker = { x: 191, y: y1 - 318 };

    const resident = (x: number, h: number, face: number, hat: Townsbird['hat'], line: string): void => {
      this.town.push({ x, y: y2 - h, on: -1, face, hat, line, quiet: 0 });
    };
    resident(200, 16, -1, 'chef', 'That awning is not a trampoline.');
    resident(10, 122, 1, 'bonnet', 'Mind the washing.');
    resident(308, 290, -1, 'cap', 'Stairs? What are stairs?');
    resident(124, 474, 1, 'bowler', 'Most of us just fly.');
    resident(82, 716, 1, 'cap', 'Bucket goes up. Bucket comes down.');
    resident(10, 930, 1, 'bonnet', 'Those roofs are older than they look.');
    resident(168, 1430, 1, 'bonnet', 'Everybody is asleep. Do not ring the bell.');
    // One bird by the first of every new thing, to say what it does.
    const neighbour = (section: number, x: number, h: number, hat: Townsbird['hat'], line: string): void => {
      this.town.push({ x, y: level.sections[section]!.floor - h, on: -1, face: -1, hat, line, quiet: 0 });
    };
    neighbour(0, 172, 160, null, 'Young branches bend. Keep moving.');
    neighbour(0, 225, 724, null, 'Brambles across the way. Hop over.');
    neighbour(0, 63, 1140, null, 'Jays up there. They drop acorns. They are not sorry.');
    neighbour(1, 10, 192, 'bonnet', 'This line runs. So should you.');
    neighbour(1, 230, 746, 'bowler', 'Shutters rattle just before they shut.');
    neighbour(1, 226, 1430, 'cap', 'Cuckoos upstairs. Mind the little doors.');
    neighbour(2, 128, 126, null, 'Warm air, that. Jump in, then lean out at the top.');
    neighbour(2, 126, 740, null, 'Black clouds crackle. Then they bite.');
    neighbour(2, 247, 1424, null, 'Feathers only go down. Do not stay for the ride.');
    const basket = level.plats.find((p) => p.look === 'basket');
    if (basket) this.town.push({ x: 24, y: 0, on: basket.id, face: -1, hat: 'cap', line: 'Less ballast! Less ballast!', quiet: 0 });

    const rng = new Rng(404);
    const roost = (section: number, look: string, chance: number): void => {
      for (const p of level.plats) {
        if (p.section !== section || p.look !== look || p.path || !rng.chance(chance)) continue;
        const n = rng.int(1, look === 'wire' ? 4 : 2);
        for (let i = 0; i < n; i++) {
          const x = p.x + 5 + rng.next() * (p.w - 10);
          const u = (x - p.x) / p.w;
          const y = p.y + p.sag * 4 * u * (1 - u);
          this.flock.push({ homeX: x, homeY: y, x, y, vx: 0, vy: 0, away: 0, face: rng.pick([-1, 1]), seed: rng.next() * 9 });
        }
      }
    };
    roost(0, 'branch', 0.32);
    roost(1, 'roof', 0.8);
    roost(1, 'wire', 1);
    roost(1, 'balcony', 0.25);
    roost(2, 'bough', 0.35);

    // Pairs of eyes, watching from the dark between the trunks.
    for (let i = 0; i < 46; i++) {
      this.eyes.push({ x: rng.int(8, 312), y: y1 - rng.int(50, y1 - s1!.top - 60), seed: rng.next() * 20, gap: rng.int(4, 6) });
    }
  }

  say(text: string, voice: Voice, at: Bark['at'], life = 2.4): void {
    this.barks = this.barks.filter((b) => b.age < b.life - 0.3).slice(-1);
    this.barks.push({ text, voice, age: 0, life, at });
  }

  private spot(b: Townsbird): { x: number; y: number } {
    return b.on < 0 ? { x: b.x, y: b.y } : { x: this.sim.px[b.on]! + b.x, y: this.sim.py[b.on]! + b.y };
  }

  update(dt: number, t: number, eggX: number, eggY: number, chatty: boolean): void {
    for (const b of this.barks) b.age += dt;
    this.barks = this.barks.filter((b) => b.age < b.life);
    this.crowing = Math.max(0, this.crowing - dt);
    this.owl.face = eggX < this.owl.x ? -1 : 1;
    this.mayor.face = eggX < this.mayor.x ? -1 : 1;
    this.rooster.face = eggX < this.rooster.x ? -1 : 1;

    for (const b of this.town) {
      b.quiet = Math.max(0, b.quiet - dt);
      const p = this.spot(b);
      if (Math.abs(p.y - eggY) > 200) continue;
      if (Math.abs(p.x - eggX) > 12) b.face = eggX < p.x ? -1 : 1;
      if (chatty && !b.quiet && Math.abs(p.x - eggX) < 64 && Math.abs(p.y - eggY) < 34) {
        b.quiet = 16;
        this.say(b.line, VOICES.small, () => {
          const q = this.spot(b);
          return { x: q.x, y: q.y - 12 };
        });
      }
    }

    for (const f of this.flock) {
      if (f.away <= 0) {
        if (Math.abs(f.x - eggX) < 30 && Math.abs(f.y - eggY) < 26) {
          const dir = f.x < eggX ? -1 : 1;
          f.away = 14;
          f.vx = dir * (70 + f.seed * 6);
          f.vy = -85 - f.seed * 5;
          f.face = dir;
          this.onFlutter(f.x, f.y);
        }
        continue;
      }
      f.away -= dt;
      f.vy += (Math.sin(t * 7 + f.seed) * 60 + 26) * dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      // Come home once nobody is looking.
      if (f.away <= 0) {
        if (Math.abs(f.homeY - eggY) < 260) f.away = 1;
        else {
          f.x = f.homeX;
          f.y = f.homeY;
        }
      }
    }

    if (Math.abs(this.pecker.y - eggY) < 170) {
      const beat = t % 3.4;
      const now = beat < 0.7 ? Math.floor(beat / 0.1) : -1;
      if (now !== this.knock && now >= 0) this.onKnock(this.pecker.x, this.pecker.y);
      this.knock = now;
    }
  }

  draw(s: Surface, t: number, top: number, bottom: number, speaking: Speaker | null, talking: boolean): void {
    const seen = (y: number): boolean => y > top - 20 && y < bottom + 50;
    for (const e of this.eyes) {
      if (!seen(e.y)) continue;
      const c = (t * 0.35 + e.seed) % 7;
      if (c > 3.4 || (c * 6) % 5 < 0.22) continue;
      if (s.get(e.x - 2, e.y) !== CLEAR || s.get(e.x + e.gap + 2, e.y) !== CLEAR) continue;
      const look = Math.sin(t * 0.5 + e.seed) > 0.3 ? 'The woods/Eyes in the dark/Looking right' : 'The woods/Eyes in the dark/Looking left';
      for (const d of [0, e.gap]) stand(s, look, e.x + d + 1, e.y + 2);
    }

    const beak = (who: Speaker): boolean => speaking === who && talking && (t * 11) % 2 < 1;
    const blink = (seed: number): boolean => (t + seed) % 3.7 < 0.13;
    const put = (a: Surface, x: number, y: number, face: number): void => s.blit(a, x - a.w / 2, y - a.h + 1, { flip: face < 0 });
    if (seen(this.owl.y)) put(beak(this.owl) ? OWL.talk : blink(0) ? OWL.blink : OWL.idle, this.owl.x, this.owl.y, 1);
    if (seen(this.mayor.y)) put(beak(this.mayor) ? MAYOR.talk : blink(1) ? MAYOR.blink : MAYOR.idle, this.mayor.x, this.mayor.y, this.mayor.face);
    if (seen(this.rooster.y)) put(this.crowing > 0 ? ROOSTER.crow : beak(this.rooster) ? ROOSTER.talk : blink(2) ? ROOSTER.blink : ROOSTER.idle, this.rooster.x, this.rooster.y, this.rooster.face);

    if (seen(this.pecker.y)) {
      const beat = t % 3.4;
      const hit = beat < 0.7 && (beat / 0.1) % 1 < 0.5;
      const a = WOODPECKER[hit ? 1 : 0]!;
      s.blit(a, this.pecker.x + (hit ? 7 : 6) - a.w / 2, this.pecker.y - a.h, { flip: true });
    }

    for (const b of this.town) {
      const p = this.spot(b);
      if (!seen(p.y)) continue;
      const hop = Math.max(0, Math.sin(t * 2.3 + b.x)) > 0.96 ? 1 : 0;
      const a = SPARROW.stand;
      put(a, p.x, p.y - hop, b.face);
      if (b.hat) {
        const h = HATS[b.hat];
        const hx = p.x + b.face * 0.8;
        s.blit(h, hx - h.w / 2 + (b.face > 0 ? 0 : 0), p.y - 9 - h.h - hop + 1, { flip: b.face < 0 });
      }
    }

    for (const f of this.flock) {
      if (!seen(f.y)) continue;
      if (f.away > 0) put(Math.sin(t * 34 + f.seed) > 0 ? SPARROW.flapUp : SPARROW.flapDown, f.x, f.y, f.face);
      else {
        const c = (t + f.seed) % 4.2;
        put(c < 0.9 && (c * 5) % 2 < 1 ? SPARROW.peck : SPARROW.stand, f.x, f.y, f.face);
      }
    }
  }

  /** Where a speaking bird's beak is. */
  static beakOf(who: Speaker): { x: number; y: number } {
    return { x: who.x, y: who.y - 24 };
  }
}
