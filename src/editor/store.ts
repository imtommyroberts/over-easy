/** What the editor knows: the sprites on GitHub, and the edits in this browser that are not there yet. */
import { sprite } from '../engine/sprite.ts';
import type { Surface } from '../engine/surface.ts';
import { SPRITES } from '../game/art/sprites.ts';
import { style } from '../game/art/style.ts';
import { readSprites, replaceSprite } from './format.ts';
import type { Entry } from './format.ts';
import * as github from './github.ts';
import type { Pull } from './github.ts';

interface Draft {
  art: string;
  /** What it looked like on GitHub when the edit began. */
  base: string;
}

/** Which list of sprites this page is for. */
const WORK = github.spriteWork(style.bits);
const FILE = WORK.files[0]!;
const DRAFTS = `over-easy-editor-drafts${style.bits === 32 ? '' : `-${style.bits}`}`;

export const parts = (id: string): { category: string; name: string; pose: string } => {
  const [category = '', name = '', pose = ''] = id.split('/');
  return { category, name, pose };
};
export const title = (id: string): string => `${parts(id).name}, ${parts(id).pose.toLowerCase()}`;

export class Store extends github.Desk {
  /** Until GitHub answers, the sprites this page was built with. */
  entries: Entry[] = Object.entries<string>(style.bits === 32 ? SPRITES : style.sprites).map(([id, art]) => ({ id, art: art.replace(/^\n/, ''), note: '' }));
  /** Sprites the open pull request changes. */
  waiting = new Set<string>();
  private drafts: Record<string, Draft> = {};

  constructor() {
    super();
    try {
      this.drafts = JSON.parse(localStorage.getItem(DRAFTS) ?? '{}') as Record<string, Draft>;
    } catch {
      // Unreadable drafts are no use to anybody.
    }
  }

  async load(): Promise<void> {
    const pull = await github.openPull(WORK);
    const main = readSprites((await github.readFile(FILE, 'main')).text);
    const now = pull ? readSprites((await github.readFile(FILE, pull.branch)).text) : main;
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
    const { pull, texts } = await github.push(WORK, (t) => sending.reduce((all, s) => replaceSprite(all, s.id, s.art), t), `Redraw ${names}`, this.me);
    // Drawing may have carried on in the meantime: keep that, measured from what was sent.
    for (const s of sending) {
      const d = this.drafts[s.id];
      if (d) d.base = s.art;
    }
    this.entries = readSprites(texts[0]!);
    this.pushed(pull);
    sending.forEach((s) => this.waiting.add(s.id));
    this.tidy();
  }

  async merge(): Promise<void> {
    if (this.pull && (await this.land(WORK))) this.waiting.clear();
  }
}
