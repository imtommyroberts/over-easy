import { clamp } from '../engine/math.ts';
import { BLACK, WHITE } from '../engine/palette.ts';
import type { Surface } from '../engine/surface.ts';
import { box, stand } from './art/art.ts';
import { drawText, LINE_HEIGHT, measure, textWidth, wrapText } from './art/font.ts';
import { style } from './art/style.ts';
import type { Box } from '../engine/textfield.ts';
import { checkName, tidyName } from '../../leaderboard/names.ts';
import { jumpsOf } from './board.ts';
import type { Board, Climb, Entry, Refusal, Standings } from './board.ts';
import { clockText } from './hud.ts';
import { count, lines, refused, say } from './script.ts';
import type { Device } from './script.ts';
import type { Controls } from './sim.ts';

type Page = 'stats' | 'name' | 'board';

interface Button {
  label: string;
  act: () => void;
}

const ROW = 11;
/** Capitals are wide, so they need a wider card, with less room around the words. */
const sizes = (): { WIDTH: number; pad: number; gap: number } => (style.capitals ? { WIDTH: 240, pad: 4, gap: 4 } : { WIDTH: 200, pad: 6, gap: 6 });
const ink = (): number => (style.dark ? WHITE : BLACK);

/** The card at the end: how the climb went, then the leaderboard for anybody who wants it. */
export class Finale {
  page: Page = 'stats';
  /** What has been typed so far. */
  text: string;
  /** Where the typing point is, if somebody is keeping track of it. */
  caret: number | null = null;
  /** The letters that are selected, from the first to just after the last. */
  selected: readonly [from: number, to: number] = [0, 0];
  problem: Refusal | null = null;
  busy = false;
  added = false;
  standings: Standings | null = null;

  private climb: Climb;
  private best: number;
  private board: Board | null;
  private leave: () => void;
  private click: () => void;
  private age = 0;
  private pick = 0;
  private steered = 0;
  private hits: { box: Box; act: () => void }[] = [];
  private box: Box | null = null;
  /** Bumped whenever the player moves on, so that a slow reply cannot drag them back. */
  private asked = 0;

  constructor(climb: Climb, best: number, board: Board | null, click: () => void, leave: () => void) {
    this.climb = climb;
    this.best = best;
    this.board = board;
    this.click = click;
    this.leave = leave;
    this.text = board?.name ?? '';
  }

  // ------------------------------------------------------------------ what you can do

  private get buttons(): Button[] {
    const again: Button = { label: say('The card at the end/Button/Play again'), act: this.leave };
    const join: Button = { label: say('The card at the end/Button/Join the leaderboard'), act: () => this.turn('name') };
    if (!this.board) return [again];
    if (this.page === 'stats') return [join, { label: say('The card at the end/Button/See the leaderboard'), act: () => this.look() }, again];
    if (this.page === 'name') {
      return this.busy ? [] : [{ label: say('Adding your name/Button/Add'), act: () => this.submit() }, { label: say('Adding your name/Button/Go back'), act: () => this.turn('stats') }];
    }
    if (this.problem) return [{ label: say('The leaderboard/Button/Try again'), act: () => this.look() }, again];
    return this.added ? [again] : [join, again];
  }

  private turn(page: Page): void {
    this.page = page;
    this.pick = 0;
    this.problem = null;
    this.busy = false;
    this.box = null;
    this.asked++;
  }

  /** A pad has no letters on it, so offer a name to be going on with. */
  suggest(): void {
    if (this.page !== 'name' || this.text) return;
    const names = lines('Adding your name/Suggested names');
    this.type(names[Math.floor(Math.random() * names.length)]!);
  }

  /** Take what the text box says; give back what it should say. */
  type(raw: string): string {
    this.text = tidyName(raw);
    this.problem = null;
    return this.text;
  }

  submit(): void {
    if (!this.board || this.busy || this.page !== 'name') return;
    const checked = checkName(this.text);
    if ('problem' in checked) {
      this.problem = checked.problem;
      return;
    }
    this.busy = true;
    this.problem = null;
    this.hear(this.board.add(this.text, this.climb), (s) => {
      this.turn('board');
      this.standings = s;
      this.added = true;
    });
  }

  back(): void {
    if (this.page === 'name') this.turn('stats');
  }

  private look(): void {
    this.turn('board');
    this.standings = null;
    this.busy = true;
    this.hear(this.board!.look(), (s) => (this.standings = s));
  }

  private hear(reply: Promise<Standings | Refusal>, then: (s: Standings) => void): void {
    const mine = ++this.asked;
    void reply.then((r) => {
      if (mine !== this.asked) return;
      this.busy = false;
      if (typeof r === 'string') this.problem = r;
      else then(r);
    });
  }

  // ------------------------------------------------------------------ input

  /** Where to type, while there is somewhere to type. */
  get field(): Box | null {
    return this.page === 'name' && !this.busy ? this.box : null;
  }

  /** The gap between letters nearest to `x`, for pointing at the name. */
  letterAt(x: number): number {
    let at = 0;
    while (at < this.text.length && x > (this.typedAt(at) + this.typedAt(at + 1)) / 2) at++;
    return at;
  }

  /** Where letter `n` of the name begins. */
  private typedAt(n: number): number {
    return (this.box?.x ?? 0) + 6 + (n ? textWidth(this.text.slice(0, n)) + 1 : 0);
  }

  update(dt: number, pad: Controls): void {
    this.age += dt;
    const { buttons } = this;
    if (!buttons.length) return;
    const way = Math.sign(pad.x);
    if (way && way !== this.steered) {
      this.pick = clamp(this.pick + way, 0, buttons.length - 1);
      if (buttons.length > 1) this.click();
    }
    this.steered = way;
    // Whoever was hurrying the lodger along should not skip this by accident.
    if (pad.pressed && this.age > 1.2) this.press(buttons[Math.min(this.pick, buttons.length - 1)]!.act);
  }

  tap(x: number, y: number): void {
    const hit = this.hits.find(({ box: b }) => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h);
    if (hit) this.press(hit.act);
  }

  private press(act: () => void): void {
    this.click();
    act();
  }

  // ------------------------------------------------------------------ drawing

  /** The bottom edge of the card stays clear of `below`. */
  draw(s: Surface, viewW: number, below: number, device: Device, t: number): void {
    this.hits = [];
    const { WIDTH } = sizes();
    // A wide card has to stay below the buttons in the corner.
    const over = style.capitals ? 28 : 5;
    const room = Math.max(3, Math.min(10, Math.floor((below - over - 45) / ROW)));
    const lines = this.page === 'stats' ? this.stats.length : this.page === 'name' ? 4 : clamp(this.standings ? this.standings.top.length + 1 : 4, 4, room);
    const h = 47 + lines * ROW;
    const x = Math.round((viewW - WIDTH) / 2);
    const y = Math.max(over, Math.round(below - h));
    const open = clamp(this.age / 0.22, 0, 1);
    const hh = Math.max(4, Math.round(h * open));
    box(s, 'Interface/Box/Light', x - 1, y - 1, WIDTH + 2, hh + 2);
    if (open < 1) return;
    const mid = x + WIDTH / 2;
    const title = say(this.page === 'stats' ? 'The card at the end/Title' : this.page === 'name' ? 'Adding your name/Title' : 'The leaderboard/Title');
    drawText(s, title, mid, y + (style.capitals ? 9 : 6), ink(), { scale: style.capitals ? 1 : 2, align: 'center', room: WIDTH - 16 });
    if (this.page === 'stats') this.drawStats(s, x, y + 27);
    else if (this.page === 'name') this.drawName(s, x, y + 27, t);
    else this.drawBoard(s, x, y + 27, lines);
    if (this.page !== 'stats' || this.age > 1.2) this.drawButtons(s, mid, y + h - 17, device);
  }

  private get stats(): (readonly [what: string, much: string])[] {
    const { seconds, falls } = this.climb;
    const jumps = jumpsOf(this.climb);
    return [
      [say('The card at the end/Your time'), clockText(seconds)],
      ...(jumps === null ? [] : [[say('The card at the end/Your jumps'), String(jumps)] as const]),
      [say('The card at the end/Your falls'), String(falls)],
      [say('The card at the end/Your best time'), clockText(this.best)],
    ];
  }

  private drawStats(s: Surface, x: number, y: number): void {
    const { WIDTH } = sizes();
    this.stats.forEach(([k, v], i) => {
      if (this.age < 0.4 + i * 0.18) return;
      drawText(s, k, x + 12, y + i * ROW, ink(), { room: WIDTH - 24 - 40 });
      drawText(s, v, x + WIDTH - 12, y + i * ROW, ink(), { align: 'right' });
    });
  }

  private drawName(s: Surface, x: number, y: number, t: number): void {
    const { WIDTH } = sizes();
    const { seconds, falls } = this.climb;
    const field = { x: x + 12, y, w: WIDTH - 24, h: 17 };
    this.box = field;
    box(s, 'Interface/Name box/Empty', field.x, field.y, field.w, field.h);
    const [from, to] = this.selected;
    const marked = !this.busy && to > from;
    if (marked) box(s, 'Interface/Leaderboard/Your row', this.typedAt(from) - 2, field.y + 3, this.typedAt(to) - this.typedAt(from) + 3, 12);
    drawText(s, this.text, this.typedAt(0), field.y + 5, ink());
    if (!this.busy && !marked && t % 1 < 0.6) stand(s, 'Interface/Name box/Cursor', this.typedAt(this.caret ?? this.text.length) + 0.5, field.y + 13);
    const note = this.busy ? say('Adding your name/Please wait') : this.problem ? refused(this.problem)
      : say('Adding your name/Your climb', { time: clockText(seconds), falls: count(falls) });
    this.remark(s, note, x + WIDTH / 2, y + 26);
  }

  private remark(s: Surface, text: string, x: number, y: number): void {
    const room = sizes().WIDTH - 16;
    const all = style.capitals ? wrapText(text, room) : [text];
    all.forEach((line, i) => drawText(s, line, x, y + i * LINE_HEIGHT - (all.length - 1) * 5, ink(), { align: 'center', room }));
  }

  private drawBoard(s: Surface, x: number, y: number, lines: number): void {
    const { WIDTH } = sizes();
    const only = (text: string): void => this.remark(s, text, x + WIDTH / 2, y + 14);
    if (this.problem) return only(refused(this.problem));
    if (!this.standings) return only(say('The leaderboard/Please wait'));
    const { top, you } = this.standings;
    if (!top.length) return only(say('The leaderboard/Empty'));
    // Anybody who is not among the best shown gets the last line to themselves.
    const rows: Entry[] = top.slice(0, lines - 1);
    if (you && you.rank > rows.length) rows[rows.length - 1] = you;
    const [jumps, time] = [x + WIDTH - 54, x + WIDTH - 12];
    drawText(s, say('The leaderboard/Above the jumps'), jumps, y, ink(), { align: 'right', room: 46 });
    drawText(s, say('The leaderboard/Above the times'), time, y, ink(), { align: 'right', room: 36 });
    rows.forEach((r, i) => {
      const ry = y + (i + 1) * ROW;
      if (r.you) box(s, 'Interface/Leaderboard/Your row', x + 6, ry - 2, WIDTH - 12, ROW);
      drawText(s, String(r.rank), x + 24, ry, ink(), { align: 'right' });
      drawText(s, tidyName(r.name), x + 32, ry, ink());
      drawText(s, r.jumps == null ? '-' : String(r.jumps), jumps, ry, ink(), { align: 'right' });
      drawText(s, clockText(r.ms / 1000), time, ry, ink(), { align: 'right' });
    });
  }

  private drawButtons(s: Surface, mid: number, y: number, device: Device): void {
    const { buttons } = this;
    const { WIDTH, pad, gap } = sizes();
    const wide = buttons.map((b) => textWidth(b.label) + pad * 2);
    const all = wide.reduce((a, w) => a + w, 0) + gap * (buttons.length - 1);
    measure(buttons.map((b) => b.label).join('  '), all, WIDTH - pad * 2);
    let x = Math.round(mid - all / 2);
    buttons.forEach((b, i) => {
      const w = wide[i]!;
      const on = i === Math.min(this.pick, buttons.length - 1);
      box(s, on ? 'Interface/Choice/Picked' : 'Interface/Choice/Waiting', x, y, w, 13);
      drawText(s, b.label, x + pad, y + 3, on ? WHITE : ink());
      // Thumbs are bigger than buttons.
      this.hits.push({ box: { x: x - gap / 2, y: y - 6, w: w + gap, h: 30 }, act: b.act });
      x += w + gap;
    });
    if (device === 'touch' || !buttons.length) return;
    const hint = this.page === 'name' && device === 'keys' ? say('Adding your name/Which keys')
      : say(`The card at the end/${buttons.length > 1 ? 'Choosing' : 'Only one button'}/${device === 'pad' ? 'With a gamepad' : 'On a keyboard'}`);
    drawText(s, hint, mid, y + 21, WHITE, { align: 'center', edge: BLACK });
  }
}
