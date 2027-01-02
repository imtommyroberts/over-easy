import { Rng } from '../engine/math.ts';
import type { Surface } from '../engine/surface.ts';
import { ledge, stand } from './art/art.ts';
import type { SpriteId } from './art/art.ts';
import { drawSparrow, HATS } from './art/birds.ts';
import type { Hat } from './art/birds.ts';
import { flicker, idle, pecking } from './art/motion.ts';
import type { IdlePose } from './art/motion.ts';
import { style } from './art/style.ts';
import type { Level } from './level/types.ts';
import { cloudy, COVER } from './paint/kit.ts';
import { say } from './script.ts';
import type { Sim } from './sim.ts';
import type { Speaker, Spot, Voice } from './talk.ts';

export const VOICES = {
  owl: { pitch: 300, spread: 60, wave: 'triangle' },
  mayor: { pitch: 430, spread: 90, wave: 'triangle' },
  rooster: { pitch: 560, spread: 140, wave: 'square' },
  lodger: { pitch: 240, spread: 40, wave: 'square' },
  small: { pitch: 980, spread: 320, wave: 'triangle' },
} satisfies Record<string, Voice>;

interface Townsbird {
  x: number;
  y: number;
  /** Rides on this platform, if set; x/y are then relative to it. */
  on: number;
  face: number;
  hat: Hat | null;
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

export interface Bark {
  text: string;
  voice: Voice;
  age: number;
  life: number;
  at: () => { x: number; y: number };
  /** Where its bubble goes, in the world. */
  spot: Spot;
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
  private pecker: { x: number; y: number };
  private sim: Sim;
  /** Set when a timid bird takes off, so the game can make a noise about it. */
  onFlutter: (x: number, y: number) => void = () => {};
  onKnock: (x: number, y: number) => void = () => {};
  /** Finds room for a remark. Set by the game, which knows what is on the screen. */
  findRoom: (text: string, beak: { x: number; y: number }) => Spot = (_text, { x, y }) => ({ x, y, room: 0 });
  private knock = false;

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

    // Birds are light, and do not sink into a cloud as far as an egg does.
    const above = (x: number, y: number): number => (level.plats.some((p) => cloudy(p) && p.y === y && x >= p.x && x <= p.x + p.w) ? COVER - 2 : 0);
    for (const b of level.birds) this.town.push({ x: b.x, y: b.y - above(b.x, b.y), on: -1, face: b.face, hat: b.hat in HATS ? b.hat as Hat : null, line: b.line, quiet: 0 });
    const basket = level.plats.find((p) => p.look === 'basket');
    if (basket) this.town.push({ x: 24, y: 0, on: basket.id, face: -1, hat: 'cap', line: say('Birds in passing/Sparrow in the balloon'), quiet: 0 });

    const rng = new Rng(404);
    const roost = (section: number, look: string, chance: number): void => {
      for (const p of level.plats) {
        if (p.section !== section || p.look !== look || p.path || !rng.chance(chance)) continue;
        const n = Math.min(rng.int(1, look === 'wire' ? 4 : 2), Math.max(1, Math.floor((p.w - 10) / 16)));
        for (let i = 0; i < n; i++) {
          // Each has a stretch of it, so that two never look like one.
          const x = p.x + 5 + ((i + 0.4 + rng.next() * 0.2) / n) * (p.w - 10);
          const u = (x - p.x) / p.w;
          const y = p.y + p.sag * 4 * u * (1 - u);
          if (this.town.some((b) => b.on < 0 && Math.abs(b.y - y) < 12 && Math.abs(b.x - x) < 16)) continue;
          this.flock.push({ homeX: x, homeY: y, x, y, vx: 0, vy: 0, away: 0, face: rng.pick([-1, 1]), seed: rng.next() * 9 });
        }
      }
    };
    roost(0, 'branch', 0.32);
    roost(1, 'roof', 0.8);
    roost(1, 'wire', 1);
    roost(1, 'balcony', 0.25);
    roost(2, 'branch', 0.35);

  }

  say(text: string, voice: Voice, at: Bark['at'], life = 2.4): void {
    this.barks = this.barks.filter((b) => b.age < b.life - 0.3).slice(-1);
    this.barks.push({ text, voice, age: 0, life, at, spot: this.findRoom(text, at()) });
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
      const now = pecking(t);
      if (now && !this.knock) this.onKnock(this.pecker.x, this.pecker.y);
      this.knock = now;
    }
  }

  draw(s: Surface, t: number, top: number, bottom: number, speaking: Speaker | null, talking: boolean): void {
    const seen = (y: number): boolean => y > top - 20 && y < bottom + 50;
    // Everybody keeps the same time, but not all in step.
    const speaker = (drawn: (pose: IdlePose | 'Talking') => SpriteId, who: Speaker, face: number): void => {
      if (!seen(who.y)) return;
      const pose = speaking === who && talking ? (flicker(t) ? 'Talking' : 'Idle 1') : idle(t);
      stand(s, drawn(pose), who.x, who.y, { flip: face < 0 });
    };
    speaker((pose) => `Birds/Owl/${pose}`, this.owl, 1);
    speaker((pose) => `Birds/Mayor/${pose}`, this.mayor, this.mayor.face);
    if (this.crowing > 0) stand(s, 'Birds/Rooster/Talking', this.rooster.x, this.rooster.y, { flip: this.rooster.face < 0 });
    else speaker((pose) => `Birds/Rooster/${pose}`, this.rooster, this.rooster.face);

    if (seen(this.pecker.y) && style.bits === 8) {
      // On a twig, clear of the trunk, or nobody would see a black bird.
      ledge(s, 'The tree/Jay branch/Not for standing on', this.pecker.x + 5, this.pecker.y, 20, false);
      stand(s, `Birds/Woodpecker/${pecking(t) ? 'Pecking' : 'Resting'}`, this.pecker.x + 16, this.pecker.y, { flip: true });
    } else if (seen(this.pecker.y)) stand(s, `Birds/Woodpecker/${pecking(t) ? 'Pecking' : 'Resting'}`, this.pecker.x + 4, this.pecker.y, { flip: true });

    for (const b of this.town) {
      const p = this.spot(b);
      if (seen(p.y)) drawSparrow(s, p.x, p.y, b.face, b.hat, idle(t, b.x));
    }

    for (const f of this.flock) {
      if (!seen(f.y)) continue;
      if (f.away > 0) stand(s, `Birds/Sparrow/Flying ${flicker(t + f.seed) ? 1 : 2}`, f.x, f.y, { flip: f.face < 0 });
      else drawSparrow(s, f.x, f.y, f.face, null, idle(t, f.seed * 4));
    }
  }

  /** Where a speaking bird's beak is. */
  static beakOf(who: Speaker): { x: number; y: number } {
    return { x: who.x, y: who.y - 24 };
  }
}
