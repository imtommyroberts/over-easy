/** What the level editor knows: the climbs on GitHub, and the edits in this browser that are not there yet. */
import { CLIMBS } from '../game/level/index.ts';
import { COURSE, LAYOUT } from '../game/level/layout.ts';
import { isThing, readClimb, writeClimb, writeThing } from '../game/level/things.ts';
import type { Line } from '../game/level/things.ts';
import * as github from './github.ts';
import type { Checks, Person, Pull } from './github.ts';
import { climbIn, courseIn, replaceClimb, replaceCourse } from './layoutfile.ts';

interface Draft {
  text: string;
  /** What the climb was on GitHub when the edit began. */
  base: string;
}

const DRAFTS = 'over-easy-level-drafts';
/** Things that change how a climb looks, but not how long it takes. */
const HARMLESS = new Set(['bird', 'decor']);

const climbsIn = (file: string): string[] => CLIMBS.map((c, i) => {
  const text = climbIn(file, c.key);
  if (text === null) throw new Error(`Could not find ${c.name} in the level file.`);
  // Complain now rather than halfway through drawing it.
  readClimb(text, i);
  return text;
});

export class LevelStore {
  me: Person | null = null;
  pull: Pull | null = null;
  checks: Checks | null = null;
  merged = false;
  /** Climbs the open pull request changes. */
  waiting = new Set<number>();
  /** Until GitHub answers, the climbs this page was built with. */
  private there: string[] = CLIMBS.map((c) => LAYOUT[c.key]);
  private live: string[] = this.there;
  private liveCourse = COURSE;
  private drafts: Record<string, Draft> = {};
  /** Said once, if edits from last time cannot be used any more. */
  lost = '';

  constructor() {
    try {
      this.drafts = JSON.parse(localStorage.getItem(DRAFTS) ?? '{}') as Record<string, Draft>;
    } catch {
      // Unreadable drafts are no use to anybody.
    }
    CLIMBS.forEach((c, i) => {
      const d = this.drafts[c.key];
      if (!d) return;
      try {
        readClimb(d.text, i);
      } catch {
        delete this.drafts[c.key];
        this.lost = `The game has changed since you last edited ${c.name}, and those edits no longer fit it.`;
      }
    });
  }

  async load(): Promise<void> {
    const pull = await github.openPull(github.LEVEL_WORK);
    const main = await github.readFile(github.LEVEL_WORK, 'main').then((f) => f.text, (e: unknown) => {
      if (e instanceof github.Refused && e.status === 404) return '';
      throw e;
    });
    // Before this file exists on GitHub there is nothing to learn from it.
    if (!main) return;
    const now = pull ? (await github.readFile(github.LEVEL_WORK, pull.branch)).text : main;
    this.live = climbsIn(main);
    this.liveCourse = courseIn(main);
    this.there = climbsIn(now);
    this.pull = pull;
    this.waiting = new Set(CLIMBS.map((_, i) => i).filter((i) => this.there[i] !== this.live[i]));
    this.tidy();
  }

  async signIn(): Promise<void> {
    const key = github.getKey();
    this.me = key ? await github.whoIs(key) : null;
  }

  /** As it stands: the edit in this browser if there is one, or else what is on GitHub. */
  text(i: number): string {
    return this.drafts[CLIMBS[i]!.key]?.text ?? this.there[i]!;
  }
  lines(i: number): Line[] {
    return readClimb(this.text(i), i);
  }

  get edited(): number[] {
    return CLIMBS.map((_, i) => i).filter((i) => this.drafts[CLIMBS[i]!.key]);
  }
  /** Somebody else has changed this climb since the edit began. */
  overtaken(i: number): boolean {
    const d = this.drafts[CLIMBS[i]!.key];
    return !!d && d.base !== this.there[i];
  }
  /** Go ahead and replace what is on GitHub with the edit here. */
  insist(i: number): void {
    this.drafts[CLIMBS[i]!.key]!.base = this.there[i]!;
    this.keep();
  }

  edit(i: number, text: string): void {
    const { key } = CLIMBS[i]!;
    if (text === this.there[i]) delete this.drafts[key];
    else this.drafts[key] = { text, base: this.drafts[key]?.base ?? this.there[i]! };
    this.keep();
  }
  forget(i: number): void {
    delete this.drafts[CLIMBS[i]!.key];
    this.keep();
  }
  private tidy(): void {
    CLIMBS.forEach((c, i) => {
      if (this.drafts[c.key]?.text === this.there[i]) delete this.drafts[c.key];
    });
    this.keep();
  }
  private keep(): void {
    localStorage.setItem(DRAFTS, JSON.stringify(this.drafts));
  }

  /** Whether times on the live leaderboard would no longer be a fair comparison. */
  get unfair(): boolean {
    const rules = (text: string, i: number): string => readClimb(text, i).filter(isThing).filter((t) => !HARMLESS.has(t.look)).map(writeThing).join();
    return CLIMBS.some((_, i) => this.text(i) !== this.live[i] && rules(this.text(i), i) !== rules(this.live[i]!, i));
  }

  async push(fresh: boolean): Promise<void> {
    if (!this.me) throw new Error('Connect to GitHub first.');
    const sending = this.edited.map((i) => ({ i, ...CLIMBS[i]!, text: writeClimb(this.lines(i)), base: this.drafts[CLIMBS[i]!.key]!.base }));
    const { pull, text } = await github.push(github.LEVEL_WORK, (file) => {
      let out = file;
      for (const s of sending) {
        if (climbIn(out, s.key) !== s.base) throw new Error(`${s.name} has changed on GitHub since you started editing it. Reload the page to choose which one to keep.`);
        out = replaceClimb(out, s.key, s.text);
      }
      return fresh ? replaceCourse(out, this.liveCourse + 1) : out;
    }, `Rearrange ${sending.map((s) => s.name).join(' and ')}`, this.me);
    // Editing may have carried on in the meantime: keep that, measured from what was sent.
    for (const s of sending) {
      const d = this.drafts[s.key];
      if (d) d.base = s.text;
    }
    this.there = climbsIn(text);
    this.checks = null;
    this.merged = false;
    this.pull = pull;
    this.waiting = new Set(CLIMBS.map((_, i) => i).filter((i) => this.there[i] !== this.live[i]));
    this.tidy();
  }

  async check(): Promise<void> {
    if (this.pull) this.checks = await github.checks(this.pull.sha);
  }

  async merge(): Promise<void> {
    if (!this.pull) return;
    await github.merge(this.pull);
    this.pull = null;
    this.checks = null;
    this.waiting.clear();
    this.merged = true;
    this.live = this.there;
    this.liveCourse = courseIn((await github.readFile(github.LEVEL_WORK, 'main')).text);
  }
}
