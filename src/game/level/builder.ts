import type { Beat, Bird, Decor, DecorLayer, Hazard, Level, Path, Plat, PlatKind, Section, Sock, Updraft, Wind } from './types.ts';
import { FIELD } from './types.ts';
import { JUMP } from '../tuning.ts';

type Extra = Partial<Pick<Plat, 'side' | 'power' | 'sag' | 'path' | 'goal' | 'h' | 'run' | 'beat'>>;

/** Margin of world either side of the playfield, for wide windows. */
export const MARGIN = 160;
/** From the hub of the great wheel to its steps. There is one drawing of the wheel, so there is one size. */
export const WHEEL = 40;

/**
 * Levels are written bottom-up: `h` is height above the current section's floor, which reads much
 * more naturally for a climb than screen coordinates do.
 */
export class Builder {
  readonly plats: Plat[] = [];
  readonly winds: Wind[] = [];
  readonly socks: Sock[] = [];
  readonly hazards: Hazard[] = [];
  readonly updrafts: Updraft[] = [];
  readonly sections: Section[] = [];
  readonly birds: Bird[] = [];
  readonly decor: Decor[] = [];
  private floorY = 0;

  /** Begin a section `height` tall. The previous section's finish line becomes this one's floor. */
  section(height: number, spawnX: number, walled = true): void {
    const index = this.sections.length;
    if (index > 0) this.floorY = this.sections[index - 1]!.top;
    this.sections.push({ floor: this.floorY, top: this.floorY - height, spawnX });
    this.put('still', -MARGIN, 0, FIELD + MARGIN * 2, 'floor', { goal: index - 1, h: index === 0 ? 120 : 8 }, index === 0);
    if (walled) {
      this.block('edge', -MARGIN, height, MARGIN, height, 'l');
      this.block('edge', FIELD, height, MARGIN, height, 'r');
    }
  }

  private put(kind: PlatKind, x: number, h: number, w: number, look: string, extra: Extra = {}, solid = false): Plat {
    const p: Plat = {
      id: this.plats.length, kind, solid, x, y: this.floorY - h, w, h: 6, look,
      side: '', section: this.sections.length - 1, power: 0, sag: 0, run: 0, beat: null, path: null, goal: -1, seed: this.plats.length, ...extra,
    };
    this.plats.push(p);
    return p;
  }

  /** Stand on it, or jump up through it. */
  ledge(look: string, x: number, h: number, w: number, side: Plat['side'] = ''): Plat {
    return this.put('still', x, h, w, look, { side });
  }
  /** Blocks on every side; reaches `depth` below its top. */
  block(look: string, x: number, h: number, w: number, depth: number, side: Plat['side'] = ''): Plat {
    return this.put('still', x, h, w, look, { side, h: depth }, true);
  }
  crumbly(look: string, x: number, h: number, w: number, side: Plat['side'] = ''): Plat {
    return this.put('crumble', x, h, w, look, { side });
  }
  /** `rise` is roughly how high it throws you. */
  bouncy(look: string, x: number, h: number, w: number, rise: number, extra: Pick<Extra, 'side' | 'path'> = {}): Plat {
    return this.put('bounce', x, h, w, look, { power: Math.sqrt(2 * JUMP.gravity * rise), ...extra });
  }
  /** `run` drags you sideways: the line is on a pulley. */
  rope(look: string, x: number, h: number, w: number, sag: number, run = 0): Plat {
    return this.put('rope', x, h, w, look, { sag, run });
  }
  /** Rooted at `side`; the tip droops by up to `sag` the longer you stand there. */
  bendy(look: string, x: number, h: number, w: number, side: 'l' | 'r', sag: number): Plat {
    return this.put('bend', x, h, w, look, { side, sag });
  }
  /** There for `open` seconds out of every `period`. */
  timed(look: string, x: number, h: number, w: number, side: 'l' | 'r', open: number, period: number, phase = 0): Plat {
    return this.put('timed', x, h, w, look, { side, beat: { period, phase, on: open / period } });
  }
  mover(look: string, x: number, h: number, w: number, path: Path): Plat {
    return this.put('mover', x, h, w, look, { path });
  }
  gust(from: number, to: number, force: number, period: number, phase = 0): void {
    this.winds.push({ y0: this.floorY - to, y1: this.floorY - from, force, period, phase });
  }
  /** Hangs still in the calm, stirs before a gust, and flies while it blows. */
  sock(x: number, h: number): void {
    this.socks.push({ x, y: this.floorY - h });
  }
  private danger(look: Hazard['look'], x: number, h: number, w: number, tall: number, dir = 0, beat: Beat | null = null, drop = 0): Hazard {
    const id = this.hazards.length;
    const d: Hazard = { id, look, section: this.sections.length - 1, x, y: this.floorY - h, w, h: tall, dir, beat, drop, seed: id };
    this.hazards.push(d);
    return d;
  }
  /** Thorns growing on top of a ledge at height `h`. */
  bramble(x: number, h: number, w: number, dir = 0): Hazard {
    return this.danger('bramble', x, h + 7, w, 7, dir);
  }
  /** Somebody at height `from` drops an acorn down onto height `to`, every `period` seconds. */
  acorns(x: number, from: number, to: number, period: number, phase = 0): Hazard {
    const time = Math.sqrt((2 * (from - to)) / 620);
    return this.danger('acorn', x - 3, from, 6, 8, 0, { period, phase, on: time / period }, from - to - 8);
  }
  /** A cuckoo behind a little door in the wall, just above the ledge at height `h`. */
  cuckoo(side: 'l' | 'r', wall: number, h: number, period: number, phase = 0): void {
    const reach = 15;
    this.danger('cuckoo', side === 'l' ? wall : wall - reach, h + 15, reach, 11, side === 'l' ? 1 : -1, { period, phase, on: 0.55 / period });
  }
  /** A thundercloud: a ledge that is no place to stand once every `period`. */
  storm(x: number, h: number, w: number, period: number, phase = 0): Plat {
    this.danger('spark', x + 1, h + 9, w - 2, 9, 0, { period, phase, on: 0.4 / period });
    return this.ledge('storm', x, h, w);
  }
  /** Feathers drifting down one after another from height `from` to height `to`. */
  feathers(x: number, from: number, to: number, count: number, period: number, ax = 5): void {
    for (let i = 0; i < count; i++) this.mover('feather', x, from, 26, { kind: 'fall', drop: from - to, ax, period, phase: i / count });
  }
  /** A wheel with `count` steps round its rim. The hub is at `x` and height `h`. */
  wheel(x: number, h: number, w: number, count: number, period: number): void {
    for (let i = 0; i < count; i++) this.mover('step', x - w / 2, h, w, { kind: 'round', r: WHEEL, period, phase: i / count });
  }
  updraft(x: number, w: number, from: number, to: number): void {
    this.updrafts.push({ x0: x, x1: x + w, y0: this.floorY - to, y1: this.floorY - from });
  }
  /** Somebody who lives here, and says something when the egg comes by. */
  bird(x: number, h: number, face: number, hat: string, line: string): void {
    this.birds.push({ x, y: this.floorY - h, face, hat, line });
  }
  /** Any sprite at all, just to look at. `x` is its middle and `h` its bottom edge. */
  decorate(art: string, x: number, h: number, flip: boolean, layer: DecorLayer): void {
    this.decor.push({ art, section: this.sections.length - 1, x, y: this.floorY - h, flip, layer });
  }
  /** The finish line of the last section. */
  finish(look: string, x: number, w: number): Plat {
    const s = this.sections[this.sections.length - 1]!;
    return this.put('still', x, s.floor - s.top, w, look, { goal: this.sections.length - 1 });
  }

  done(): Level {
    return { plats: this.plats, winds: this.winds, socks: this.socks, hazards: this.hazards, updrafts: this.updrafts, sections: this.sections, birds: this.birds, decor: this.decor };
  }
}
