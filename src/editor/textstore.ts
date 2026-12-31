/** What the text editor knows: the words on GitHub, and the edits in this browser that are not there yet. */
import { CLIMBS } from '../game/level/index.ts';
import { LAYOUT } from '../game/level/layout.ts';
import { readClimb, writeClimb } from '../game/level/things.ts';
import { TEXT } from '../game/text.ts';
import * as github from './github.ts';
import type { Pull, Versions } from './github.ts';
import { birdsIn, carryWords, climbIn, replaceClimb } from './layoutfile.ts';
import { faults, rehearse } from './stage.ts';
import type { Local } from './stage.ts';
import { readTexts, replaceText } from './textfile.ts';

export interface Entry {
  id: string;
  text: string;
  note: string;
  /** Set for what the birds in the climbs say, which is kept with the birds. */
  bird?: Local & { n: number; height: number };
}

interface Draft {
  text: string;
  /** What it said on GitHub when the edit began. */
  base: string;
}

const DRAFTS = 'over-easy-text-drafts';
const birdId = (climb: number, n: number): string => `${CLIMBS[climb]!.name}/Bird ${n + 1}`;

/** Everything there is to edit, out of the two files it is kept in. */
export function entriesIn(texts: string, layout: string): Entry[] {
  return [...readTexts(texts), ...CLIMBS.flatMap((c, climb) => {
    const lines = readClimb(climbIn(layout, c.key) ?? '', climb);
    return birdsIn(lines).map((b, n) => ({ id: birdId(climb, n), text: b.s.say!, note: '', bird: { climb, n, hat: b.s.hat!, height: b.n.h! } }));
  })];
}

/** The same two files with these texts changed. Birds may have been added or moved, so they are known by what they said. */
function rewritten(file: string, path: string, changes: readonly { entry: Entry; text: string; base: string }[]): string {
  const moved = (id: string): Error => new Error(`"${id}" has changed on GitHub since you started editing it. Reload the page to choose which one to keep.`);
  if (path === github.TEXT_FILE) {
    const now = new Map(readTexts(file).map((t) => [t.id, t.text]));
    return changes.filter((c) => !c.entry.bird).reduce((out, { entry, text, base }) => {
      if (now.get(entry.id) !== base) throw moved(entry.id);
      return replaceText(out, entry.id, text);
    }, file);
  }
  return CLIMBS.reduce((out, c, climb) => {
    const mine = changes.filter(({ entry }) => entry.bird?.climb === climb);
    if (!mine.length) return out;
    const lines = readClimb(climbIn(out, c.key) ?? '', climb);
    const birds = birdsIn(lines);
    // Find them all before changing any, or one bird's new words could be taken for another's old ones.
    const found = mine.map(({ entry, base }) => {
      const same = birds[entry.bird!.n]?.s.say === base ? birds[entry.bird!.n] : birds.find((b) => b.s.say === base);
      if (!same) throw moved(entry.id);
      return same;
    });
    found.forEach((b, i) => (b.s.say = mine[i]!.text));
    return replaceClimb(out, c.key, writeClimb(lines));
  }, file);
}

/** The words as edited here, on top of whatever else has changed. Gives up if both sides changed the same text. */
function mix({ base, ours, theirs }: Versions, path: string): string | null {
  if (path === github.TEXT_FILE) {
    const [was, now] = [base, theirs].map((f) => new Map(readTexts(f).map((t) => [t.id, t.text]))) as [Map<string, string>, Map<string, string>];
    let out = theirs;
    for (const { id, text } of readTexts(ours)) {
      if (text === was.get(id) || text === now.get(id)) continue;
      if (now.get(id) !== was.get(id)) return null;
      out = replaceText(out, id, text);
    }
    return out;
  }
  let out = theirs;
  for (const [i, c] of CLIMBS.entries()) {
    const [was, mine, now] = [climbIn(base, c.key), climbIn(ours, c.key), climbIn(theirs, c.key)];
    if (was === null || mine === null || now === null) return null;
    if (mine === was) continue;
    const both = carryWords(was, mine, now, i, true);
    if (both === null) return null;
    out = replaceClimb(out, c.key, both);
  }
  return out;
}

export class TextStore extends github.Desk {
  /** Until GitHub answers, the words this page was built with. */
  entries: Entry[] = [
    ...Object.entries(TEXT).map(([id, text]) => ({ id, text, note: '' })),
    ...entriesIn('', CLIMBS.map((c) => `\n  ${c.key}: \`${LAYOUT[c.key]}\``).join('')),
  ];
  /** Texts the open pull request changes. */
  waiting = new Set<string>();
  /** Said once, if edits from last time have nowhere to go any more. */
  lost = '';
  private drafts: Record<string, Draft> = {};

  constructor() {
    super();
    try {
      this.drafts = JSON.parse(localStorage.getItem(DRAFTS) ?? '{}') as Record<string, Draft>;
    } catch {
      // Unreadable drafts are no use to anybody.
    }
    this.rehearse();
  }

  /** Have the pictures say what is written here. */
  private rehearse(): void {
    for (const e of this.entries) if (!e.bird) rehearse(e.id, this.text(e.id));
  }

  async load(): Promise<void> {
    const pull = await github.openPull(github.TEXT_WORK);
    const read = async (ref: string): Promise<Entry[]> => {
      const [texts, layout] = await Promise.all(github.TEXT_WORK.files.map((f) => github.readFile(f, ref)));
      return entriesIn(texts!.text, layout!.text);
    };
    const main = await read('main').catch((e: unknown) => {
      // Before the file exists on GitHub there is nothing to learn from it.
      if (e instanceof github.Refused && e.status === 404) return null;
      throw e;
    });
    if (!main) return;
    this.entries = pull ? await read(pull.branch) : main;
    this.follow(pull, main);
    this.settle();
  }

  private follow(pull: Pull | null, main: Entry[]): void {
    const was = new Map(main.map((e) => [e.id, e.text]));
    this.pull = pull;
    this.waiting = new Set(pull ? this.entries.filter((e) => was.get(e.id) !== e.text).map((e) => e.id) : []);
  }

  /** Match the edits kept in this browser to the texts as they are now. */
  private settle(): void {
    const gone: string[] = [];
    const kept: Record<string, Draft> = {};
    for (const [id, d] of Object.entries(this.drafts)) {
      const there = this.entry(id);
      if (there && (there.text === d.base || !there.bird)) kept[id] = d;
      else {
        // A bird that has moved down the list, or one whose words have been changed by somebody else.
        const home = /^(.*\/)Bird \d+$/.exec(id)?.[1];
        const same = home && this.entries.find((e) => e.bird && e.id.startsWith(home) && e.text === d.base && !kept[e.id]);
        if (same) kept[same.id] = d;
        else if (there) kept[id] = d;
        else gone.push(d.text.trim().replaceAll('\n', ' / '));
      }
    }
    this.drafts = kept;
    this.lost = gone.length ? `The game no longer has a place for something you wrote: ${gone.map((t) => `"${t}"`).join(', ')}` : '';
    this.tidy();
  }

  entry(id: string): Entry | undefined {
    return this.entries.find((e) => e.id === id);
  }

  /** As it stands: the edit in this browser if there is one, or else what is on GitHub. */
  text(id: string): string {
    return this.drafts[id]?.text ?? this.entry(id)?.text ?? '';
  }

  get edited(): string[] {
    return this.entries.filter((e) => this.drafts[e.id]).map((e) => e.id);
  }
  /** What is wrong with each line of a text, if anything. */
  faults(id: string): string[] {
    return faults(id, this.text(id), this.entry(id)?.bird);
  }
  /** Edits that need something put right. These are kept back when the others are pushed. */
  get stuck(): string[] {
    return this.edited.filter((id) => this.overtaken(id) || this.faults(id).some(Boolean));
  }
  /** Somebody else has changed this text since the edit began. */
  overtaken(id: string): boolean {
    const d = this.drafts[id];
    return !!d && d.base !== this.entry(id)?.text;
  }
  /** Go ahead and replace what is on GitHub with the edit here. */
  insist(id: string): void {
    this.drafts[id]!.base = this.entry(id)!.text;
    this.keep();
  }

  edit(id: string, text: string): void {
    const there = this.entry(id)!.text;
    if (text === there) delete this.drafts[id];
    else this.drafts[id] = { text, base: this.drafts[id]?.base ?? there };
    this.keep();
  }
  forget(id: string): void {
    delete this.drafts[id];
    this.keep();
  }
  private tidy(): void {
    for (const e of this.entries) if (this.drafts[e.id]?.text === e.text) delete this.drafts[e.id];
    this.keep();
  }
  private keep(): void {
    localStorage.setItem(DRAFTS, JSON.stringify(this.drafts));
    this.rehearse();
  }

  async push(ids: readonly string[]): Promise<void> {
    if (!this.me) throw new Error('Connect to GitHub first.');
    const sending = ids.map((id) => ({ entry: this.entry(id)!, text: this.text(id), base: this.drafts[id]!.base }));
    const names = sending.length > 2 ? `${sending.length} texts` : sending.map((s) => s.entry.id.replaceAll('/', ', ')).join(' and ');
    const { pull, texts } = await github.push(github.TEXT_WORK, (file, path) => rewritten(file, path, sending), `Reword ${names}`, this.me);
    // Writing may have carried on in the meantime: keep that, measured from what was sent.
    for (const s of sending) {
      const d = this.drafts[s.entry.id];
      if (d) d.base = s.text;
    }
    this.entries = entriesIn(texts[0]!, texts[1]!);
    this.pushed(pull);
    for (const s of sending) this.waiting.add(s.entry.id);
    this.settle();
  }

  async merge(): Promise<void> {
    if (!this.pull) return;
    if (await this.land(github.TEXT_WORK, mix)) return this.waiting.clear();
    const { pull } = this;
    await this.load();
    this.pull = pull;
  }
}
