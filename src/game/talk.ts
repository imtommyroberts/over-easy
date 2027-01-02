import { clamp, easeOut } from '../engine/math.ts';
import { BLACK, WHITE } from '../engine/palette.ts';
import { style } from './art/style.ts';
import type { Surface } from '../engine/surface.ts';
import { art, box, stand } from './art/art.ts';
import type { SpriteId } from './art/art.ts';
import { drawText, LINE_HEIGHT, measure, wrapText } from './art/font.ts';

export interface Voice {
  /** Base pitch in Hz and how much it wanders. */
  pitch: number;
  spread: number;
  wave: OscillatorType;
}

export interface Speaker {
  /** Between its feet, in the world. */
  x: number;
  y: number;
  voice: Voice;
  /** Its picture in the box, facing right. */
  portrait: SpriteId;
}

export interface Page {
  who: Speaker;
  /** The player's side of it. Its picture goes on the left, and everybody else's on the right. */
  yours: boolean;
  text: string;
}

const CPS = 46;
/** Any more would not go beside a picture. */
const MOST_LINES = 5;

/** A conversation, one page at a time. The player turns the pages. */
export class Talk {
  private pages: Page[];
  private at = 0;
  private shown = 0;
  private age = 0;
  private done: () => void;
  private chirp: (v: Voice, ch: string) => void;
  over = false;

  constructor(pages: Page[], chirp: (v: Voice, ch: string) => void, done: () => void) {
    this.pages = pages;
    this.chirp = chirp;
    this.done = done;
  }

  get page(): Page | null {
    return this.over ? null : this.pages[this.at] ?? null;
  }
  get text(): string {
    return this.page?.text ?? '';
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
    if (now > before && now % 3 === 1 && /[a-z0-9]/i.test(this.text[now - 1] ?? '')) this.chirp(this.page!.who.voice, this.text[now - 1]!);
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
    if (this.at < this.pages.length) return;
    this.over = true;
    this.done();
  }

  draw(s: Surface, viewW: number, t: number): void {
    const { page } = this;
    if (!page) return;
    // The box opens once. After that only what is in it changes.
    const open = this.at ? 1 : easeOut(clamp(this.age / 0.16, 0, 1));
    drawTalk(s, viewW, page, Math.floor(this.shown), !this.talking && t % 0.8 < 0.5, open);
  }
}

/** How far the box is from the edges of the screen, how wide it gets, and the room around what is in it. */
const BOX = { edge: 5, most: 330, pad: 8 };

/** The box along the top of the screen, with a picture of whoever is speaking. `shown` letters can be seen so far. */
export function drawTalk(s: Surface, viewW: number, { who, yours, text }: Page, shown: number, more: boolean, open = 1): void {
  const picture = art(who.portrait);
  const w = Math.min(Math.round(viewW) - BOX.edge * 2, BOX.most);
  const full = MOST_LINES * LINE_HEIGHT + 11;
  const h = Math.max(8, Math.round(full * open));
  const x = Math.round((viewW - w) / 2);
  const y = BOX.edge;
  box(s, 'Interface/Box/Light', x, y, w, h);
  if (open < 1) return;

  const aside = picture.w + BOX.pad * 2;
  stand(s, who.portrait, yours ? x + BOX.pad + picture.w / 2 : x + w - BOX.pad - picture.w / 2, y + Math.round((h + picture.h) / 2), { flip: !yours });

  const room = w - aside - BOX.pad;
  const lines = wrapText(text, room);
  measure(text, lines.length, MOST_LINES, 'lines');
  const left = yours ? x + aside : x + BOX.pad;
  const top = y + Math.round((h - lines.length * LINE_HEIGHT) / 2) + 1;
  let rest = shown;
  lines.forEach((line, i) => {
    if (rest > 0) drawText(s, line.slice(0, rest), left, top + i * LINE_HEIGHT, style.dark ? WHITE : BLACK, { room });
    rest -= line.length + 1;
  });
  if (more) stand(s, 'Interface/Speech bubble/More to come', yours ? x + w - 9 : x + w - aside - 1, y + h - 5);
}
