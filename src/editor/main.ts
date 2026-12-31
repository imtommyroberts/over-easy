import { sprite } from '../engine/sprite.ts';
import { Easel } from './easel.ts';
import { getKey, KEY_FORM, setKey, whoIs } from './github.ts';
import { el, paint } from './paper.ts';
import { parts, Store } from './store.ts';

const store = new Store();
const page = document.querySelector<HTMLElement>('#page')!;
const account = document.querySelector<HTMLElement>('#account')!;
const bar = document.querySelector<HTMLElement>('#bar')!;
let easel: Easel | null = null;
let loaded = false;
let busy = '';
let problem = '';
let sure = false;
let scrolled = 0;
let watching: ReturnType<typeof setTimeout> | undefined;
let since = 0;

const button = (label: string, act: () => void, look = '', on = true): HTMLButtonElement => {
  const b = el('button', { type: 'button', class: look, disabled: !on }, label);
  b.addEventListener('click', act);
  return b;
};
const say = (e: unknown): string => (e instanceof Error ? e.message : 'Something went wrong.');

// ---------------------------------------------------------------- all the sprites

function shelf(): HTMLElement {
  const main = el('main', { class: 'shop' });
  const edited = new Set(store.edited);
  const categories = [...new Set(store.entries.map((e) => parts(e.id).category))];
  // Poses of the same thing are shown at the same size.
  const size = new Map<string, number>();
  const kin = (id: string): string => id.slice(0, id.lastIndexOf('/'));
  for (const e of store.entries) {
    const a = store.surface(e.id);
    size.set(kin(e.id), Math.min(size.get(kin(e.id)) ?? 6, 132 / a.w, 132 / a.h));
  }
  // Ways down a long page.
  const jumps = el('nav', { class: 'jumps' });
  main.append(jumps);
  for (const category of categories) {
    const grid = el('div', { class: 'grid' });
    for (const e of store.entries.filter((x) => parts(x.id).category === category)) {
      const { name, pose } = parts(e.id);
      const a = sprite(store.art(e.id));
      const canvas = el('canvas', { class: 'pixels' });
      paint(canvas, a);
      const z = size.get(kin(e.id))!;
      canvas.style.width = `${a.w * (z >= 1 ? Math.floor(z) : z)}px`;
      const tag = edited.has(e.id) ? 'Edited' : store.waiting.has(e.id) ? 'In pull request' : '';
      grid.append(el('a', { class: 'card', href: `#${encodeURIComponent(e.id)}` },
        el('span', { class: 'box' }, canvas, tag && el('span', { class: 'tag' }, tag)),
        el('span', { class: 'name' }, name), el('span', { class: 'pose' }, pose)));
    }
    const section = el('section', {}, el('h2', {}, category), grid);
    jumps.append(button(category, () => section.scrollIntoView({ behavior: 'smooth' }), 'link'));
    main.append(section);
  }
  return main;
}

function show(): void {
  const id = decodeURIComponent(location.hash.slice(1));
  if (easel) easel.close();
  else if (page.firstChild) scrolled = window.scrollY;
  easel = null;
  if (id && store.entry(id)) {
    if (!loaded) return page.replaceChildren(el('main', { class: 'studio' }, el('p', { class: 'note' }, 'Fetching the latest sprites\u2026')));
    easel = new Easel(store, id, showBar, () => void push([id]));
    page.replaceChildren(easel.root);
    window.scrollTo(0, 0);
    easel.open();
    document.title = `${parts(id).name}: ${parts(id).pose} \u2013 Over Easy sprites`;
  } else {
    page.replaceChildren(shelf());
    window.scrollTo(0, scrolled);
    document.title = 'Over Easy sprites';
  }
  showBar();
}

// ---------------------------------------------------------------- pushing and merging

function showBar(): void {
  const { pull } = store;
  const edited = store.edited.length;
  const lines: HTMLElement[] = [];
  const line = (text: string, ...buttons: (Node | null)[]): void => void lines.push(el('div', { class: 'line' }, el('span', {}, text), ...buttons));
  if (problem) line(problem, button('Close', () => {
    problem = '';
    showBar();
  }));
  if (busy) line(busy);
  else {
    if (edited && !easel) {
      line(`${edited} edited sprite${edited === 1 ? ' is' : 's are'} saved in this browser only.`, button(edited === 1 ? 'Push change' : `Push all ${edited}`, () => void push(store.edited), 'main'));
    }
    if (pull) {
      const n = store.waiting.size;
      const link = el('a', { href: pull.url, target: '_blank', rel: 'noopener' }, 'View on GitHub');
      const what = `Pull request ${pull.number} has ${n} redrawn sprite${n === 1 ? '' : 's'}.`;
      const stuck = store.checks === 'failed';
      const ready = store.checks === 'passed' || (store.checks === null && Date.now() - since > 60_000);
      if (sure) {
        line('Merging puts this in the live game for everybody who plays it.', button('Cancel', () => {
          sure = false;
          showBar();
        }), button('Merge and go live', () => void merge(), 'main'));
      } else {
        line(`${what} ${stuck ? 'Its tests failed, so it cannot be merged from here.' : ready ? 'Ready to merge.' : 'Tests are running, which takes about two minutes.'}`, link, button('Merge', () => {
          if (!store.me) return connect(() => showBar());
          sure = true;
          showBar();
        }, 'main', ready));
      }
    }
    if (store.merged && !pull) line('Merged. The live game updates in a few minutes.', button('Close', () => {
      store.merged = false;
      showBar();
    }));
  }
  bar.replaceChildren(...lines);
  bar.hidden = !lines.length;
}

/** Look in on the tests until they are done. */
function watch(): void {
  clearTimeout(watching);
  since = Date.now();
  const look = async (): Promise<void> => {
    if (!store.pull) return;
    await store.check().catch(() => {});
    if (!sure) showBar();
    if (store.checks !== 'passed' && store.checks !== 'failed' && Date.now() - since < 15 * 60_000) watching = setTimeout(() => void look(), 12_000);
  };
  void look();
}

async function work(doing: string, job: () => Promise<void>): Promise<void> {
  if (busy) return;
  busy = doing;
  problem = '';
  sure = false;
  showBar();
  try {
    await job();
  } catch (e) {
    problem = say(e);
  }
  busy = '';
  if (easel) easel.refresh();
  else show();
  showBar();
}

async function push(ids: string[]): Promise<void> {
  if (!store.me) return connect(() => void push(ids));
  await work('Pushing to GitHub\u2026', async () => {
    await store.push(ids);
    watch();
  });
}

async function merge(): Promise<void> {
  await work('Merging\u2026', () => store.merge());
}

// ---------------------------------------------------------------- the key

function connect(then: () => void = () => {}): void {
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
      store.me = me;
      box.close();
      showAccount();
      then();
    }, (err: unknown) => {
      wrong.textContent = say(err);
      go.disabled = false;
    });
  });
  box.append(form);
  box.addEventListener('close', () => box.remove());
  document.body.append(box);
  box.showModal();
}

function showAccount(): void {
  account.replaceChildren(...(store.me
    ? [el('span', {}, `Connected as ${store.me.login}`), button('Disconnect', () => {
      setKey('');
      store.me = null;
      showAccount();
    }, 'link')]
    : [button('Connect to GitHub', () => connect(), 'link')]));
}

// ---------------------------------------------------------------- opening the page

window.addEventListener('hashchange', show);
show();
showAccount();
void (async () => {
  if (getKey()) await store.signIn().catch((e: unknown) => void (problem = say(e)));
  showAccount();
  await store.load().catch((e: unknown) => void (problem ||= `Showing the sprites this page was built with. ${say(e)}`));
  loaded = true;
  if (store.pull) watch();
  show();
})();
