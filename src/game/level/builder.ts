import type { Level, Path, Plat, PlatKind, Section, Wind } from './types.ts';
import { FIELD } from './types.ts';
import { JUMP } from '../tuning.ts';

type Extra = Partial<Pick<Plat, 'side' | 'power' | 'sag' | 'path' | 'goal' | 'h'>>;

/** Margin of world either side of the playfield, for wide windows. */
export const MARGIN = 160;

/**
 * Levels are written bottom-up: `h` is height above the current section's floor, which reads much
 * more naturally for a climb than screen coordinates do.
 */
export class Builder {
  readonly plats: Plat[] = [];
  readonly winds: Wind[] = [];
  readonly sections: Section[] = [];
  private floorY = 0;

  /** Begin a section `height` tall. The previous section's finish line becomes this one's floor. */
  section(name: string, height: number, spawnX: number, walled = true): void {
    const index = this.sections.length;
    if (index > 0) this.floorY = this.sections[index - 1]!.top;
    this.sections.push({ name, floor: this.floorY, top: this.floorY - height, spawnX });
    this.put('still', -MARGIN, 0, FIELD + MARGIN * 2, 'floor', { goal: index - 1, h: index === 0 ? 120 : 8 }, index === 0);
    if (walled) {
      this.block('edge', -MARGIN, height, MARGIN, height, 'l');
      this.block('edge', FIELD, height, MARGIN, height, 'r');
    }
  }

  private put(kind: PlatKind, x: number, h: number, w: number, look: string, extra: Extra = {}, solid = false): Plat {
    const p: Plat = {
      id: this.plats.length, kind, solid, x, y: this.floorY - h, w, h: 6, look,
      side: '', section: this.sections.length - 1, power: 0, sag: 0, path: null, goal: -1, ...extra,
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
  rope(look: string, x: number, h: number, w: number, sag: number): Plat {
    return this.put('rope', x, h, w, look, { sag });
  }
  mover(look: string, x: number, h: number, w: number, path: Path): Plat {
    return this.put('mover', x, h, w, look, { path });
  }
  gust(from: number, to: number, force: number, period: number, phase = 0): void {
    this.winds.push({ y0: this.floorY - to, y1: this.floorY - from, force, period, phase });
  }
  /** The finish line of the last section. */
  finish(look: string, x: number, w: number): Plat {
    const s = this.sections[this.sections.length - 1]!;
    return this.put('still', x, s.floor - s.top, w, look, { goal: this.sections.length - 1 });
  }

  done(): Level {
    return { plats: this.plats, winds: this.winds, sections: this.sections };
  }
}
