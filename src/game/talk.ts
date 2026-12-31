import { clamp, easeOutBack } from '../engine/math.ts';
import { BLACK } from '../engine/palette.ts';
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
/** How wide the words in a bubble may be: somebody talking to you, a remark in passing, and the sparrow in the corner. */
export const BUBBLE = { talk: 158, bark: 128, heckle: 150 };
/** Any taller and a bubble reaches the clock. */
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

  draw(s: Surface, sx: number, sy: number, viewW: number, viewH: number, t: number): void {
    if (this.over) return;
    const pop = easeOutBack(clamp(this.age / 0.16, 0, 1));
    const more = !this.talking && t % 0.8 < 0.5;
    bubble(s, this.text, Math.floor(this.shown), sx, sy, viewW, viewH, pop, more, Math.min(BUBBLE.talk, viewW - 34));
  }
}

/** White box, black type, small tail. `shown` characters are visible. */
export function bubble(
  s: Surface, text: string, shown: number, tipX: number, tipY: number,
  viewW: number, viewH: number, pop: number, more: boolean, maxWidth: number,
): void {
  const lines = wrapText(text, maxWidth);
  const widest = Math.max(...lines.map((l) => textWidth(l)));
  measure(text, widest, maxWidth);
  measure(text, lines.length, MOST_LINES, 'lines');
  const w = widest + 14;
  const full = lines.length * LINE_HEIGHT + 9;
  const h = Math.max(6, Math.round(full * pop));
  const x = Math.round(clamp(tipX - w * 0.42, 6, viewW - w - 6));
  let y = Math.round(tipY - 9 - h);
  const below = y < 30 && tipY + 12 + h < viewH;
  if (below) y = Math.round(tipY + 30);
  y = Math.max(5, y);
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
    if (left > 0) drawText(s, line.slice(0, left), x + 7, y + 6 + i * LINE_HEIGHT, BLACK);
    left -= line.length + 1;
  });
  if (more) stand(s, 'Interface/Speech bubble/More to come', x + w - 7.5, y + h - 3);
}
