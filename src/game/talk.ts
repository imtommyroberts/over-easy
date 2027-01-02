import { clamp, easeOutBack } from '../engine/math.ts';
import { BLACK, WHITE } from '../engine/palette.ts';
import { style } from './art/style.ts';
import type { Surface } from '../engine/surface.ts';
import { art, box, stand } from './art/art.ts';
import { drawText, LINE_HEIGHT, measure, textWidth, wrapText } from './art/font.ts';

export interface Voice {
  /** Base pitch in Hz and how much it wanders. */
  pitch: number;
  spread: number;
  wave: OscillatorType;
}

export interface Speaker {
  /** World position of the beak: the bubble's tail points here. */
  x: number;
  y: number;
  voice: Voice;
}

export interface Page {
  text: string;
  /** Runs when this page opens. */
  then?: () => void;
}

const CPS = 46;
/** How wide the words in a bubble may be: somebody talking to you, and a remark in passing. */
export const BUBBLE = {
  get talk(): number {
    return style.capitals ? 208 : 158;
  },
  get bark(): number {
    return style.capitals ? 176 : 128;
  },
};
/** Any taller and a bubble fills the screen. */
const MOST_LINES = 5;

/** A bird speaking, one page at a time. The player turns the pages. */
export class Talk {
  readonly who: Speaker;
  private pages: Page[];
  private at = 0;
  private shown = 0;
  private age = 0;
  private done: () => void;
  private chirp: (v: Voice, ch: string) => void;
  over = false;

  constructor(who: Speaker, pages: Page[], chirp: (v: Voice, ch: string) => void, done: () => void) {
    this.who = who;
    this.pages = pages;
    this.chirp = chirp;
    this.done = done;
    pages[0]?.then?.();
  }

  get text(): string {
    return this.pages[this.at]?.text ?? '';
  }
  /** Beak moving right now? */
  get talking(): boolean {
    return !this.over && this.shown < this.text.length;
  }

  update(dt: number): void {
    this.age += dt;
    if (!this.talking) return;
    const before = Math.floor(this.shown);
    const last = this.text[before - 1] ?? '';
    // Punctuation takes a breath.
    const pace = '.!?'.includes(last) && last ? 0.16 : last === ',' ? 0.4 : 1;
    this.shown = Math.min(this.text.length, this.shown + CPS * pace * dt);
    const now = Math.floor(this.shown);
    if (now > before && now % 3 === 1 && /[a-z0-9]/i.test(this.text[now - 1] ?? '')) this.chirp(this.who.voice, this.text[now - 1]!);
  }

  /** Jump was pressed: finish the line, or turn the page. */
  press(): void {
    if (this.over || this.age < 0.12) return;
    if (this.talking) {
      this.shown = this.text.length;
      return;
    }
    this.at++;
    this.shown = 0;
    this.age = 0;
    if (this.at < this.pages.length) this.pages[this.at]!.then?.();
    else {
      this.over = true;
      this.done();
    }
  }

  /** `spot` is where the bubble goes on the screen, for when that has been worked out. */
  draw(s: Surface, sx: number, sy: number, viewW: number, viewH: number, t: number, spot: Spot | null = null): void {
    if (this.over) return;
    const pop = easeOutBack(clamp(this.age / 0.16, 0, 1));
    const more = !this.talking && t % 0.8 < 0.5;
    bubble(s, this.text, Math.floor(this.shown), sx, sy, viewW, viewH, pop, more, Math.min(BUBBLE.talk, viewW - 34), spot);
  }
}

/** A rectangle, and for something to be kept in sight, how much it matters. */
export interface Patch {
  x: number;
  y: number;
  w: number;
  h: number;
  matters: number;
}
/** Where a bubble's top left corner goes, and how wide its words may be. */
export interface Spot {
  x: number;
  y: number;
  room: number;
}

/** How big a bubble is around these lines. */
export const sizeOf = (lines: readonly string[]): { w: number; h: number } => ({ w: Math.max(...lines.map((l) => textWidth(l))) + 14, h: lines.length * LINE_HEIGHT + 9 });

/** How far a bubble may be from whoever is speaking, sideways and up or down, and how fine the search is. */
const STRAY = { x: 30, y: 72, step: 4 };
/** How many pixels of something that matters are worth covering to be one pixel nearer the speaker. */
const NEARER = 0.5;

/**
 * The best place for a bubble: inside `view`, near the beak at `tip`, and on top of as little as possible of
 * what is in `keep`. All of them are measured from the same corner. Longer, narrower bubbles are tried as well.
 */
export function findSpot(text: string, maxWidth: number, tip: { x: number; y: number }, view: Omit<Patch, 'matters'>, keep: readonly Patch[]): Spot {
  let best: Spot = { x: tip.x, y: tip.y, room: maxWidth };
  let least = Infinity;
  const seen = new Set<string>();
  for (let room = maxWidth; room >= 64; room -= 8) {
    const lines = wrapText(text, room);
    if (lines.length > MOST_LINES) break;
    const { w, h } = sizeOf(lines);
    if (seen.has(`${w} ${h}`)) continue;
    seen.add(`${w} ${h}`);
    const [left, right] = [Math.max(view.x + 6, tip.x - w - STRAY.x), Math.min(view.x + view.w - w - 6, tip.x + STRAY.x)];
    const [top, bottom] = [Math.max(view.y + 5, tip.y - 9 - h - STRAY.y), Math.min(view.y + view.h - h - 5, tip.y + 30 + STRAY.y)];
    for (let y = top; y <= bottom; y += STRAY.step) {
      // Level with the speaker there is nowhere for the tail to go.
      if (y + h > tip.y - 9 && y < tip.y + 30) continue;
      const away = y < tip.y ? tip.y - 9 - h - y : y - tip.y - 30;
      for (let x = left; x <= right; x += STRAY.step) {
        const aside = Math.max(0, x + 8 - tip.x, tip.x - (x + w - 9));
        let cost = (away + aside * 2 + Math.abs(x + w * 0.42 - tip.x) * 0.1) * NEARER;
        for (const k of keep) {
          const over = Math.min(x + w + 1, k.x + k.w) - Math.max(x - 1, k.x);
          const deep = Math.min(y + h + 1, k.y + k.h) - Math.max(y - 1, k.y);
          if (over > 0 && deep > 0) cost += over * deep * k.matters;
          if (cost >= least) break;
        }
        if (cost < least) {
          least = cost;
          best = { x, y, room };
        }
      }
    }
  }
  return best;
}

/** White box, black type, small tail. `shown` characters are visible. Without a `spot` it goes just above the speaker. */
export function bubble(
  s: Surface, text: string, shown: number, tipX: number, tipY: number,
  viewW: number, viewH: number, pop: number, more: boolean, maxWidth: number, spot: Spot | null = null,
): void {
  const lines = wrapText(text, spot?.room ?? maxWidth);
  const { w, h: full } = sizeOf(lines);
  const widest = w - 14;
  measure(text, widest, maxWidth);
  measure(text, lines.length, MOST_LINES, 'lines');
  const h = Math.max(6, Math.round(full * pop));
  const x = Math.round(spot?.x ?? clamp(tipX - w * 0.42, 6, viewW - w - 6));
  const above = Math.round(tipY - 9 - h);
  const below = spot ? spot.y > tipY : above < 30 && tipY + 12 + h < viewH;
  // It grows away from its tail.
  const y = spot ? Math.round(below ? spot.y : spot.y + full - h) : Math.max(5, below ? Math.round(tipY + 30) : above);
  const tail = Math.round(clamp(tipX, x + 8, x + w - 9));
  box(s, 'Interface/Box/Light', x - 1, y - 1, w + 2, h + 2);
  // Each tail covers one row of the box, to open up its edge.
  if (below) stand(s, 'Interface/Speech bubble/Tail up', tail + 0.5, y + 1);
  else {
    const tip = art('Interface/Speech bubble/Tail down');
    s.blit(tip, tail + 0.5 - tip.w / 2, y + h - 1);
  }
  if (h < full - 2) return;
  let left = shown;
  lines.forEach((line, i) => {
    if (left > 0) drawText(s, line.slice(0, left), x + 7, y + 6 + i * LINE_HEIGHT, style.dark ? WHITE : BLACK);
    left -= line.length + 1;
  });
  if (more) stand(s, 'Interface/Speech bubble/More to come', x + w - (style.capitals ? 4.5 : 7.5), y + h - (style.capitals ? 2 : 3));
}
