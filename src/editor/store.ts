/** What the editor knows: the sprites on GitHub, and the edits in this browser that are not there yet. */
import { sprite } from '../engine/sprite.ts';
import type { Surface } from '../engine/surface.ts';
import { SPRITES } from '../game/art/sprites.ts';
import { readSprites, replaceSprite } from './format.ts';
import type { Entry } from './format.ts';
import * as github from './github.ts';
import type { Checks, Person, Pull } from './github.ts';

interface Draft {
  art: string;
  /** What it looked like on GitHub when the edit began. */
  base: string;
}

const DRAFTS = 'over-easy-editor-drafts';

export const parts = (id: string): { category: string; name: string; pose: string } => {
  const [category = '', name = '', pose = ''] = id.split('/');
  return { category, name, pose };
};
export const title = (id: string): string => `${parts(id).name}, ${parts(id).pose.toLowerCase()}`;

export class Store {
  /** Until GitHub answers, the sprites this page was built with. */
  entries: Entry[] = Object.entries(SPRITES).map(([id, art]) => ({ id, art: art.replace(/^\n/, ''), note: '' }));
  me: Person | null = null;
  pull: Pull | null = null;
  /** Sprites the open pull request changes. */
  waiting = new Set<string>();
  checks: Checks | null = null;
  merged = false;
  private drafts: Record<string, Draft> = {};

  constructor() {
    try {
      this.drafts = JSON.parse(localStorage.getItem(DRAFTS) ?? '{}') as Record<string, Draft>;
    } catch {
      // Unreadable drafts are no use to anybody.
    }
  }

  async load(): Promise<void> {
    const pull = await github.openPull(github.SPRITE_WORK);
    const main = readSprites((await github.readFile(github.SPRITE_WORK, 'main')).text);
    const now = pull ? readSprites((await github.readFile(github.SPRITE_WORK, pull.branch)).text) : main;
    // Before this file exists on GitHub there is nothing to learn from it.
    if (!now.length) return;
    this.entries = now;
    this.follow(pull, main);
    this.tidy();
  }

  private follow(pull: Pull | null, main: Entry[]): void {
    const was = new Map(main.map((e) => [e.id, e.art]));
    this.pull = pull;
    this.waiting = new Set(pull ? this.entries.filter((e) => was.get(e.id) !== e.art).map((e) => e.id) : []);
  }

  async signIn(): Promise<void> {
    const key = github.getKey();
    this.me = key ? await github.whoIs(key) : null;
  }

  entry(id: string): Entry | undefined {
    return this.entries.find((e) => e.id === id);
  }

  /** As it stands: the edit in this browser if there is one, or else what is on GitHub. */
  art(id: string): string {
    return this.drafts[id]?.art ?? this.entry(id)?.art ?? '';
  }
  surface(id: string): Surface {
    return sprite(this.art(id));
  }

  get edited(): string[] {
    return this.entries.filter((e) => this.drafts[e.id]).map((e) => e.id);
  }
  /** Somebody else has changed this sprite since the edit began. */
  overtaken(id: string): boolean {
    const d = this.drafts[id];
    return !!d && d.base !== this.entry(id)?.art;
  }

  edit(id: string, art: string): void {
    const there = this.entry(id)!.art;
    if (art === there) delete this.drafts[id];
    else this.drafts[id] = { art, base: this.drafts[id]?.base ?? there };
    this.keep();
  }
  forget(id: string): void {
    delete this.drafts[id];
    this.keep();
  }
  private tidy(): void {
    for (const e of this.entries) if (this.drafts[e.id]?.art === e.art) delete this.drafts[e.id];
    this.keep();
  }
  private keep(): void {
    localStorage.setItem(DRAFTS, JSON.stringify(this.drafts));
  }

  async push(ids: string[]): Promise<void> {
    if (!this.me) throw new Error('Connect to GitHub first.');
    const sending = ids.map((id) => ({ id, art: this.art(id) }));
    const names = sending.length > 2 ? `${sending.length} sprites` : sending.map((s) => title(s.id)).join(' and ');
    const { pull, text } = await github.push(github.SPRITE_WORK, (t) => sending.reduce((all, s) => replaceSprite(all, s.id, s.art), t), `Redraw ${names}`, this.me);
    // Drawing may have carried on in the meantime: keep that, measured from what was sent.
    for (const s of sending) {
      const d = this.drafts[s.id];
      if (d) d.base = s.art;
    }
    this.entries = readSprites(text);
    this.checks = null;
    this.merged = false;
    this.pull = pull;
    sending.forEach((s) => this.waiting.add(s.id));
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
  }
}
