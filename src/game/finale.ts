import { clamp } from '../engine/math.ts';
import { BLACK, LINE, PAPER, WHITE } from '../engine/palette.ts';
import type { Surface } from '../engine/surface.ts';
import { box, stand } from './art/art.ts';
import { drawText, measure, textWidth } from './art/font.ts';
import type { Box } from '../engine/textfield.ts';
import { checkName, tidyName } from '../../leaderboard/names.ts';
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

const WIDTH = 176;
const ROW = 11;

/** The card at the end: how the climb went, then the leaderboard for anybody who wants it. */
export class Finale {
  page: Page = 'stats';
  /** What has been typed so far. */
  text: string;
  /** Where the typing point is, if somebody is keeping track of it. */
  caret: number | null = null;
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
    // Whoever was hurrying the stork along should not skip this by accident.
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
    const room = Math.max(3, Math.min(10, Math.floor((below - 5 - 45) / ROW)));
    const lines = this.page === 'stats' ? 4 : this.page === 'name' ? 4 : clamp(this.standings ? this.standings.top.length : 4, 4, room);
    const h = 47 + lines * ROW;
    const x = Math.round((viewW - WIDTH) / 2);
    const y = Math.max(5, Math.round(below - h));
    const open = clamp(this.age / 0.22, 0, 1);
    const hh = Math.max(4, Math.round(h * open));
    box(s, 'Interface/Box/Light', x - 1, y - 1, WIDTH + 2, hh + 2);
    if (open < 1) return;
    const mid = x + WIDTH / 2;
    const title = say(this.page === 'stats' ? 'The card at the end/Title' : this.page === 'name' ? 'Adding your name/Title' : 'The leaderboard/Title');
    drawText(s, title, mid, y + 6, BLACK, { scale: 2, align: 'center', room: WIDTH - 16 });
    if (this.page === 'stats') this.drawStats(s, x, y + 27);
    else if (this.page === 'name') this.drawName(s, x, y + 27, t);
    else this.drawBoard(s, x, y + 27, lines);
    if (this.page !== 'stats' || this.age > 1.2) this.drawButtons(s, mid, y + h - 17, device);
  }

  private drawStats(s: Surface, x: number, y: number): void {
    const { seconds, falls, rides } = this.climb;
    const rows = [
      [say('The card at the end/Your time'), clockText(seconds)], [say('The card at the end/Your falls'), String(falls)],
      [say('The card at the end/Your stork rides'), String(rides)], [say('The card at the end/Your best time'), clockText(this.best)],
    ] as const;
    rows.forEach(([k, v], i) => {
      if (this.age < 0.4 + i * 0.18) return;
      drawText(s, k, x + 12, y + i * ROW, BLACK, { room: WIDTH - 24 - 40 });
      drawText(s, v, x + WIDTH - 12, y + i * ROW, BLACK, { align: 'right' });
    });
  }

  private drawName(s: Surface, x: number, y: number, t: number): void {
    const { seconds, falls, rides } = this.climb;
    const field = { x: x + 12, y, w: WIDTH - 24, h: 17 };
    this.box = field;
    box(s, 'Interface/Name box/Empty', field.x, field.y, field.w, field.h);
    drawText(s, this.text, field.x + 6, field.y + 5, BLACK);
    if (!this.busy && t % 1 < 0.6) {
      const upTo = this.text.slice(0, this.caret ?? this.text.length);
      stand(s, 'Interface/Name box/Cursor', field.x + 6.5 + (upTo ? textWidth(upTo) + 1 : 0), field.y + 13);
    }
    const note = this.busy ? say('Adding your name/Please wait') : this.problem ? refused(this.problem)
      : say('Adding your name/Your climb', { time: clockText(seconds), falls: count('Falls', falls), rides: count('Stork rides', rides) });
    drawText(s, note, x + WIDTH / 2, y + 26, BLACK, { align: 'center', room: WIDTH - 16 });
  }

  private drawBoard(s: Surface, x: number, y: number, lines: number): void {
    const only = (text: string): void => drawText(s, text, x + WIDTH / 2, y + 14, BLACK, { align: 'center', room: WIDTH - 16 });
    if (this.problem) return only(refused(this.problem));
    if (!this.standings) return only(say('The leaderboard/Please wait'));
    const { top, you } = this.standings;
    if (!top.length) return only(say('The leaderboard/Empty'));
    // Anybody who is not among the best shown gets the last line to themselves.
    const rows: Entry[] = top.slice(0, lines);
    if (you && you.rank > rows.length) rows[rows.length - 1] = you;
    rows.forEach((r, i) => {
      const ry = y + i * ROW;
      if (r.you) box(s, 'Interface/Leaderboard/Your row', x + 6, ry - 2, WIDTH - 12, ROW);
      drawText(s, String(r.rank), x + 24, ry, BLACK, { align: 'right' });
      drawText(s, tidyName(r.name), x + 32, ry, BLACK);
      drawText(s, clockText(r.ms / 1000), x + WIDTH - 12, ry, BLACK, { align: 'right' });
    });
  }

  private drawButtons(s: Surface, mid: number, y: number, device: Device): void {
    const { buttons } = this;
    const gap = 6;
    const wide = buttons.map((b) => textWidth(b.label) + 12);
    const all = wide.reduce((a, w) => a + w, 0) + gap * (buttons.length - 1);
    measure(buttons.map((b) => b.label).join('  '), all, WIDTH - 12);
    let x = Math.round(mid - all / 2);
    buttons.forEach((b, i) => {
      const w = wide[i]!;
      const on = i === Math.min(this.pick, buttons.length - 1);
      box(s, on ? 'Interface/Choice/Picked' : 'Interface/Choice/Waiting', x, y, w, 13);
      drawText(s, b.label, x + 6, y + 3, on ? WHITE : BLACK);
      // Thumbs are bigger than buttons.
      this.hits.push({ box: { x: x - gap / 2, y: y - 6, w: w + gap, h: 30 }, act: b.act });
      x += w + gap;
    });
    if (device === 'touch' || !buttons.length) return;
    const hint = this.page === 'name' && device === 'keys' ? say('Adding your name/Which keys')
      : say(`The card at the end/${buttons.length > 1 ? 'Choosing' : 'Only one button'}/${device === 'pad' ? 'With a gamepad' : 'On a keyboard'}`);
    drawText(s, hint, mid, y + 21, LINE, { align: 'center', edge: PAPER });
  }
}
