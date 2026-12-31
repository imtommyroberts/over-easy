import { drawText, LINE_HEIGHT, textWidth, wrapText } from '../engine/font.ts';
import { clamp, easeOutBack } from '../engine/math.ts';
import { BLACK, WHITE, YOLK } from '../engine/palette.ts';
import type { Surface } from '../engine/surface.ts';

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
    bubble(s, this.text, Math.floor(this.shown), sx, sy, viewW, viewH, pop, more, Math.min(158, viewW - 34));
  }
}

/** White box, black type, small tail. `shown` characters are visible. */
export function bubble(
  s: Surface, text: string, shown: number, tipX: number, tipY: number,
  viewW: number, viewH: number, pop: number, more: boolean, maxWidth: number,
): void {
  const lines = wrapText(text, maxWidth);
  const w = Math.max(...lines.map((l) => textWidth(l))) + 14;
  const full = lines.length * LINE_HEIGHT + 9;
  const h = Math.max(6, Math.round(full * pop));
  const x = Math.round(clamp(tipX - w * 0.42, 6, viewW - w - 6));
  let y = Math.round(tipY - 9 - h);
  const below = y < 30 && tipY + 12 + h < viewH;
  if (below) y = Math.round(tipY + 30);
  y = Math.max(5, y);
  const tail = Math.round(clamp(tipX, x + 8, x + w - 9));
  s.slab(x - 1, y - 1, w + 2, h + 2, BLACK, 2);
  if (below) {
    for (let i = 0; i < 6; i++) s.rect(tail - 4 + i * 0.7, y - 6 + i, 1 + i * 1.4 + 2, 1, BLACK);
  } else for (let i = 0; i < 7; i++) s.rect(tail - 4 + i * 0.7, y + h + i, Math.max(1, 9 - i * 1.4), 1, BLACK);
  s.slab(x, y, w, h, WHITE, 2);
  if (below) for (let i = 0; i < 5; i++) s.rect(tail - 2 + (4 - i) * 0.4, y - 4 + i, 1 + i * 1.1, 1, WHITE);
  else for (let i = 0; i < 6; i++) s.rect(tail - 3 + i * 0.7, y + h - 1 + i, Math.max(1, 7 - i * 1.4), 1, WHITE);
  if (h < full - 2) return;
  let left = shown;
  lines.forEach((line, i) => {
    if (left > 0) drawText(s, line.slice(0, left), x + 7, y + 6 + i * LINE_HEIGHT, BLACK);
    left -= line.length + 1;
  });
  if (more) {
    s.rect(x + w - 10, y + h - 6, 5, 1, YOLK);
    s.rect(x + w - 9, y + h - 5, 3, 1, YOLK);
    s.rect(x + w - 8, y + h - 4, 1, 1, YOLK);
  }
}
