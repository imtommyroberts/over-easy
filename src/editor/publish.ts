/** What both editors do with GitHub: the key, the bar along the bottom, pushing and merging. */
import { getKey, KEY_FORM, setKey, whoIs } from './github.ts';
import type { Checks, Person, Pull } from './github.ts';
import { el } from './paper.ts';

/** The part of an editor's store that this needs. */
export interface Published {
  me: Person | null;
  pull: Pull | null;
  checks: Checks | null;
  /** Just merged, and nothing pushed since. */
  merged: boolean;
  signIn(): Promise<void>;
  check(): Promise<void>;
  merge(): Promise<void>;
}

type Line = (text: string, ...buttons: (Node | null)[]) => void;

export interface Wording {
  /** "3 redrawn sprites" */
  things(n: number): string;
  /** How many of them the pull request has. */
  waiting(): number;
  /** Adds a line about edits that are not on GitHub yet. */
  unsaved(line: Line): void;
  /** Something came back from GitHub: draw the page again. */
  after(): void;
}

export const button = (label: string, act: () => void, look = '', on = true): HTMLButtonElement => {
  const b = el('button', { type: 'button', class: look, disabled: !on }, label);
  b.addEventListener('click', act);
  return b;
};
const say = (e: unknown): string => (e instanceof Error ? e.message : 'Something went wrong.');

export class Publisher {
  private store: Published;
  private wording: Wording;
  private account = document.querySelector<HTMLElement>('#account')!;
  private bar = document.querySelector<HTMLElement>('#bar')!;
  private busy = '';
  private problem = '';
  private sure = false;
  private watching: ReturnType<typeof setTimeout> | undefined;
  private since = 0;

  constructor(store: Published, wording: Wording) {
    this.store = store;
    this.wording = wording;
  }

  /** Sign in with the key kept in this browser, if there is one, and fetch the latest. */
  async open(load: () => Promise<void>, otherwise: string): Promise<void> {
    this.showAccount();
    if (getKey()) await this.store.signIn().catch((e: unknown) => void (this.problem = say(e)));
    this.showAccount();
    await load().catch((e: unknown) => void (this.problem ||= `${otherwise} ${say(e)}`));
    if (this.store.pull) this.watch();
    this.showBar();
  }

  showBar(): void {
    const { pull } = this.store;
    const lines: HTMLElement[] = [];
    const line: Line = (text, ...buttons) => void lines.push(el('div', { class: 'line' }, el('span', {}, text), ...buttons));
    if (this.problem) line(this.problem, button('Close', () => {
      this.problem = '';
      this.showBar();
    }));
    if (this.busy) line(this.busy);
    else {
      this.wording.unsaved(line);
      if (pull) {
        const link = el('a', { href: pull.url, target: '_blank', rel: 'noopener' }, 'View on GitHub');
        const what = `Pull request ${pull.number} has ${this.wording.things(this.wording.waiting())}.`;
        const { checks } = this.store;
        const stuck = checks === 'failed';
        const ready = checks === 'passed' || (checks === null && Date.now() - this.since > 60_000);
        if (this.sure) {
          line('Merging puts this in the live game for everybody who plays it.', button('Cancel', () => {
            this.sure = false;
            this.showBar();
          }), button('Merge and go live', () => void this.merge(), 'main'));
        } else {
          line(`${what} ${stuck ? 'Its tests failed, so it cannot be merged from here.' : ready ? 'Ready to merge.' : 'Tests are running, which takes about two minutes.'}`, link, button('Merge', () => {
            if (!this.store.me) return this.connect(() => this.showBar());
            this.sure = true;
            this.showBar();
          }, 'main', ready));
        }
      }
      if (this.store.merged && !pull) line('Merged. The live game updates in a few minutes.', button('Close', () => {
        this.store.merged = false;
        this.showBar();
      }));
    }
    this.bar.replaceChildren(...lines);
    this.bar.hidden = !lines.length;
  }

  /** Look in on the tests until they are done. */
  private watch(): void {
    clearTimeout(this.watching);
    this.since = Date.now();
    const look = async (): Promise<void> => {
      if (!this.store.pull) return;
      await this.store.check().catch(() => {});
      if (!this.sure) this.showBar();
      const { checks } = this.store;
      if (checks !== 'passed' && checks !== 'failed' && Date.now() - this.since < 15 * 60_000) this.watching = setTimeout(() => void look(), 12_000);
    };
    void look();
  }

  private async work(doing: string, job: () => Promise<void>): Promise<void> {
    if (this.busy) return;
    this.busy = doing;
    this.problem = '';
    this.sure = false;
    this.showBar();
    try {
      await job();
    } catch (e) {
      this.problem = say(e);
    }
    this.busy = '';
    this.wording.after();
    this.showBar();
  }

  async push(job: () => Promise<void>): Promise<void> {
    if (!this.store.me) return this.connect(() => void this.push(job));
    await this.work('Pushing to GitHub\u2026', async () => {
      await job();
      this.watch();
    });
  }

  private merge(): Promise<void> {
    return this.work('Merging\u2026', () => this.store.merge());
  }

  private connect(then: () => void = () => {}): void {
    const field = el('input', { type: 'password', autocomplete: 'off', placeholder: 'github_pat_\u2026', required: true });
    field.setAttribute('aria-label', 'Access key');
    const wrong = el('p', { class: 'wrong' });
    wrong.setAttribute('role', 'alert');
    const go = el('button', { class: 'main' }, 'Connect');
    const box = el('dialog', {});
    const form = el('form', {},
      el('h1', {}, 'Connect to GitHub'),
      el('p', {}, 'Pushing needs an access key from your GitHub account. You only do this once every 90 days.'),
      el('ol', {},
        el('li', {}, el('a', { href: KEY_FORM, target: '_blank', rel: 'noopener' }, 'Open the key form on GitHub'), '. The permissions are filled in already.'),
        el('li', {}, 'Under Repository access, choose Only select repositories, then over-easy.'),
        el('li', {}, 'Press Generate token, copy it and paste it here.')),
      field, wrong,
      el('p', { class: 'note' }, 'The key stays in this browser and is only ever sent to GitHub.'),
      el('div', { class: 'actions' }, button('Cancel', () => box.close()), go));
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      go.disabled = true;
      wrong.textContent = '';
      whoIs(field.value.trim()).then((me) => {
        setKey(field.value.trim());
        this.store.me = me;
        box.close();
        this.showAccount();
        then();
      }, (err: unknown) => {
        wrong.textContent = say(err);
        go.disabled = false;
      });
    });
    ask(box, form);
  }

  private showAccount(): void {
    const { me } = this.store;
    this.account.replaceChildren(...(me
      ? [el('span', {}, `Connected as ${me.login}`), button('Disconnect', () => {
        setKey('');
        this.store.me = null;
        this.showAccount();
      }, 'link')]
      : [button('Connect to GitHub', () => this.connect(), 'link')]));
  }
}

/** Put a question in front of the page. It is thrown away once closed. */
export function ask(box: HTMLDialogElement, ...inside: Node[]): void {
  box.append(...inside);
  box.addEventListener('close', () => box.remove());
  document.body.append(box);
  box.showModal();
}
