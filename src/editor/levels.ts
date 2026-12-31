/** The level editor's page: which climb is open, checking it, trying it out and pushing it. */
import { buildLevel, CLIMBS } from '../game/level/index.ts';
import { KINDS } from '../game/level/things.ts';
import type { Line } from '../game/level/things.ts';
import { Board } from './board.ts';
import { LevelStore } from './levelstore.ts';
import { el } from './paper.ts';
import { ask, button, Publisher } from './publish.ts';
import { tryClimb } from './robot.ts';
import type { Verdict } from './robot.ts';
import { tryOut } from './tryout.ts';

const NAMES = CLIMBS.map((c) => c.name);

const store = new LevelStore();
const page = document.querySelector<HTMLElement>('#page')!;
let board: Board | null = null;
let climb = 0;
/** A height that has been gone to already. */
let pointed: string | undefined;

const desk = new Publisher(store, {
  things: (n) => `${n} changed climb${n === 1 ? '' : 's'}`,
  waiting: () => store.waiting.size,
  unsaved: (line) => {
    const { edited } = store;
    if (!edited.length) return;
    line(`Your changes to ${list(edited)} are saved in this browser only.`,
      button('Discard changes', discard), button('Push change', publish, 'main'));
  },
  after: () => show(),
});

const list = (climbs: number[]): string => climbs.map((i) => NAMES[i]!.toLowerCase()).join(' and ');
const everything = (): Line[][] => CLIMBS.map((_, i) => (board && i === climb ? board.lines : store.lines(i)));

// ---------------------------------------------------------------- the robot

const verdicts = new Map<string, Verdict>();

/** Asks once per version of a climb, however many times it is wanted. */
async function judge(i: number, stop: AbortSignal): Promise<Verdict | null> {
  const text = store.text(i);
  const known = verdicts.get(`${i} ${text}`);
  if (known) return known;
  const v = await tryClimb(buildLevel(everything()), i, stop);
  if (v) verdicts.set(`${i} ${text}`, v);
  return v;
}

const clock = (s: number): string => (s < 100 ? `${Math.round(s)} seconds` : `${Math.floor(s / 60)} min ${Math.round(s % 60)} s`);

function opinion(i: number, v: Verdict): string {
  if (v.kind === 'fine') return `${NAMES[i]} can be climbed. A practised robot takes about ${clock(v.seconds)}, and you get three minutes.`;
  if (v.kind === 'slow') return `${NAMES[i]} can be climbed, but the robot took about ${clock(v.seconds)} and sometimes ran out of time.`;
  return `The robot could not finish ${NAMES[i]!.toLowerCase()}. It got as far as height ${Math.round(v.height)} and found no way on from there. It can be wrong about unusual jumps.`;
}

function check(): void {
  const stop = new AbortController();
  const said = el('p', {}, 'A robot is trying the climb. This takes up to half a minute.');
  const actions = el('div', { class: 'actions' }, button('Close', () => box.close()));
  const box = el('dialog', {});
  box.addEventListener('close', () => stop.abort());
  ask(box, el('form', { method: 'dialog' }, el('h1', {}, 'Can it be climbed?'), said, actions));
  void judge(climb, stop.signal).then((v) => {
    if (!v) return;
    said.textContent = opinion(climb, v);
    if (v.kind === 'stuck') actions.prepend(button('Show me where', () => {
      box.close();
      board?.look(v.height);
    }, 'main'));
  });
}

// ---------------------------------------------------------------- keeping changes, or not

function discard(): void {
  const box = el('dialog', {});
  ask(box, el('form', { method: 'dialog' }, el('h1', {}, 'Discard your changes?'),
    el('p', {}, `This puts ${list(store.edited)} back to how ${store.edited.length > 1 ? 'they are' : 'it is'} on GitHub. It cannot be undone.`),
    el('div', { class: 'actions' }, button('Cancel', () => box.close()), button('Discard changes', () => {
      for (const i of store.edited) store.forget(i);
      box.close();
      show();
    }, 'main'))));
}

function publish(): void {
  const stop = new AbortController();
  const box = el('dialog', {});
  box.addEventListener('close', () => stop.abort());
  const { edited } = store;
  const results = edited.map((i) => el('p', {}, `Checking that ${NAMES[i]!.toLowerCase()} can still be climbed\u2026`));
  const fresh = el('input', { type: 'checkbox', checked: store.unfair });
  const advice = store.unfair
    ? 'You have moved things that matter to the climb, so times already on the board were set on a different one.'
    : 'Only birds and decorations have changed, so there should be no need.';
  ask(box, el('form', { method: 'dialog' }, el('h1', {}, 'Push your changes'), ...results,
    el('label', { class: 'check' }, fresh, el('span', {}, 'Start a fresh leaderboard. ', el('span', { class: 'note' }, advice))),
    el('p', { class: 'note' }, 'You do not have to wait for the robot. GitHub sends the same one up, and will not pass a climb it cannot finish.'),
    el('div', { class: 'actions' }, button('Cancel', () => box.close()), button('Push change', () => {
      const start = fresh.checked;
      box.close();
      void desk.push(() => store.push(start));
    }, 'main'))));
  void (async () => {
    for (const [k, i] of edited.entries()) {
      const v = await judge(i, stop.signal);
      if (!v) return;
      results[k]!.textContent = opinion(i, v);
      results[k]!.classList.toggle('wrong', v.kind === 'stuck');
    }
  })();
}

// ---------------------------------------------------------------- the page

function show(): void {
  // The text editor points at a bird with its climb and height.
  const [key, at] = location.hash.slice(1).split('@');
  const next = Math.max(0, CLIMBS.findIndex((c) => c.key === key));
  const height = at && at !== pointed ? Number(at) || 0 : board && next === climb ? board.height : null;
  pointed = at;
  board?.close();
  climb = next;
  document.title = `${NAMES[climb]} \u2013 Over Easy levels`;

  const undo = button('Undo', () => board!.undo());
  const redo = button('Redo', () => board!.redo());
  const notice = el('p', { class: 'notice' });
  const warn = (): void => {
    if (store.overtaken(climb)) {
      notice.replaceChildren('This climb has changed on GitHub since you started editing it.', button('Keep mine', () => {
        store.insist(climb);
        warn();
      }), button('Use the one on GitHub', () => {
        store.forget(climb);
        show();
      }));
    } else notice.replaceChildren(store.lost);
  };
  const b = new Board(climb, CLIMBS.map((_, i) => store.lines(i)), (text) => {
    store.edit(climb, text);
    store.lost = '';
    warn();
    tell();
    desk.showBar();
  });
  board = b;
  const tell = (): void => {
    undo.disabled = !b.canUndo;
    redo.disabled = !b.canRedo;
  };
  tell();
  warn();
  page.replaceChildren(el('main', { class: `level ${CLIMBS[climb]!.key}` },
    el('div', { class: 'level-head' },
      el('nav', { class: 'climbs' }, ...CLIMBS.map((c, i) => {
        const a = el('a', { href: `#${c.key}` }, NAMES[i]!);
        if (i === climb) a.setAttribute('aria-current', 'page');
        return a;
      })),
      el('div', { class: 'actions' }, undo, redo, button('Can it be climbed?', check), button('Play from here', () => {
        const { level, from } = b.start();
        b.asleep = true;
        tryOut(level, climb, from, (h) => {
          b.asleep = false;
          b.look(h);
        });
      }, 'main'))),
    notice, b.root));
  b.open(height);
  desk.showBar();
}

window.addEventListener('hashchange', show);
show();
void desk.open(() => store.load(), 'Showing the levels this page was built with.').then(() => {
  // Nothing has been touched yet, or it would have been kept as an edit, so this loses nothing.
  if (!store.edited.includes(climb) || store.overtaken(climb)) show();
});

// Handy from the console, and how the browser tests look inside.
Object.assign(globalThis, { overEasyLevels: { store, KINDS, board: () => board } });
