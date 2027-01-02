/** The text editor's page: everything a player can read, beside a picture of where they read it. */
import { CLIMBS } from '../game/level/index.ts';
import { coloursOf } from '../game/palettes.ts';
import { el, paint } from './paper.ts';
import { button, Publisher } from './publish.ts';
import { filledIn, picture } from './stage.ts';
import { isList, joined, linesOf } from './textfile.ts';
import { TextStore } from './textstore.ts';
import type { Entry } from './textstore.ts';

const store = new TextStore();
const page = document.querySelector<HTMLElement>('#page')!;
/** Whose place each climb's own birds come after. */
const AFTER = ['The owl', 'The mayor', 'The rooster'];

const desk = new Publisher(store, {
  things: (n) => `${n} changed text${n === 1 ? '' : 's'}`,
  waiting: () => store.waiting.size,
  unsaved: (line) => {
    const { edited, stuck } = store;
    if (!edited.length) return;
    const ready = edited.filter((id) => !stuck.includes(id));
    const one = edited.length === 1;
    const why = !stuck.length ? '' : !ready.length ? ` ${one ? 'It needs' : 'They need'} something put right before ${one ? 'it' : 'they'} can be pushed.`
      : ` ${stuck.length} of them need${stuck.length === 1 ? 's' : ''} something put right first.`;
    line(`${edited.length} edited text${one ? ' is' : 's are'} saved in this browser only.${why}`,
      stuck.length ? button('Show me', () => goTo(stuck[0]!)) : null,
      ready.length ? button(stuck.length ? `Push the other${ready.length === 1 ? '' : ` ${ready.length}`}` : one ? 'Push change' : `Push all ${ready.length}`, () => void desk.push(() => store.push(ready)), 'main') : null);
  },
  after: () => show(),
});

// ---------------------------------------------------------------- one place, and its picture

/** Goes with everything said in one place, and shows whichever line is being looked at. */
class View {
  readonly root = el('div', { class: 'seen' });
  private canvas = el('canvas', { class: 'pixels' });
  private entry: Entry;
  private n = 0;

  constructor(entry: Entry) {
    this.entry = entry;
    this.canvas.setAttribute('role', 'img');
  }

  look(entry = this.entry, n = this.n): void {
    this.entry = entry;
    this.n = n;
    const text = store.text(entry.id);
    const shot = picture(entry.id, text, n, entry.bird);
    this.root.replaceChildren(shot ? this.canvas : el('p', { class: 'note' }, 'This is not part of the picture.'));
    if (!shot) return;
    paint(this.canvas, shot.picture, { name: '', colours: coloursOf(shot.climb) });
    this.canvas.setAttribute('aria-label', `In the game: ${linesOf(text)[n] ?? ''}`);
  }
}
let views: View[] = [];

// ---------------------------------------------------------------- one text

const boxes = new Map<string, HTMLTextAreaElement[]>();
/** Shows what is in a box in the picture beside it. */
const seen = new WeakMap<Element, () => void>();

/** What a keyboard makes of quotes and dashes is not always what the game has letters for. */
const plainer = (text: string): string => text.replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/[\u2013\u2014]/g, '-').replace(/\u2026/g, '...').replace(/[\u00a0\t]/g, ' ');

function fit(all: readonly HTMLTextAreaElement[]): void {
  for (const t of all) t.style.height = '0';
  const tall = all.map((t) => t.scrollHeight);
  all.forEach((t, i) => (t.style.height = `${tall[i]! + 2}px`));
}

const heading = (e: Entry): string => (e.bird ? `At height ${e.bird.height}${e.bird.hat === 'none' ? '' : `, in a ${e.bird.hat === 'chef' ? 'chef\u2019s hat' : e.bird.hat}`}` : e.id.split('/').slice(2).join(', '));

/** The boxes to type in for one text. It is made again whenever it gains or loses a line. */
function writing(entry: Entry, view: View, note: boolean): HTMLElement {
  const { id } = entry;
  const root = el('div', { class: 'text' });
  const label = el('div', { class: 'label' });
  const asides = el('div', { class: 'asides' });
  const foot = el('div', { class: 'foot' });
  const list = isList(entry.text);
  let rows: { box: HTMLTextAreaElement; wrong: HTMLElement }[] = [];

  const values = (): string[] => rows.map((r) => r.box.value);
  const save = (lines: string[]): void => {
    store.edit(id, joined(lines, entry.text));
    tell();
    // Other places may have the same words in them.
    for (const v of views) v.look();
    desk.showBar();
  };
  const tell = (): void => {
    const edited = store.edited.includes(id);
    const tag = edited ? 'Edited' : store.waiting.has(id) ? 'In pull request' : '';
    label.replaceChildren(...[
      heading(entry) && el('span', {}, heading(entry)), tag && el('span', { class: 'tag' }, tag),
      entry.bird && el('a', { href: `../levels/#${CLIMBS[entry.bird.climb]!.key}@${entry.bird.height}` }, 'Show in the level'),
    ].filter((x): x is HTMLElement => !!x));
    const faults = store.faults(id);
    rows.forEach((r, n) => {
      r.wrong.textContent = faults[n] ?? '';
      r.box.classList.toggle('bad', !!faults[n]);
    });
    foot.replaceChildren(...[
      list && button('Add a line', () => arrange([...values(), ''], rows.length), 'link'),
      edited && button('Put it back', () => {
        store.forget(id);
        arrange(linesOf(store.text(id)));
      }, 'link'),
    ].filter((x): x is HTMLButtonElement => !!x));
    asides.replaceChildren(...(store.overtaken(id) ? [
      `This has changed on GitHub since you started editing it. It now says \u201c${linesOf(store.entry(id)!.text).join(' / ')}\u201d`,
      button('Keep mine', () => {
        store.insist(id);
        tell();
        desk.showBar();
      }), button('Use that one', () => {
        store.forget(id);
        arrange(linesOf(store.text(id)));
      }),
    ] : []));
    asides.classList.toggle('notice', store.overtaken(id));
  };

  /** Lay out these lines, and carry on typing in one of them. */
  const arrange = (lines: string[], focus = -1, caret = 0): void => {
    rows = lines.map((text, n) => {
      const box = el('textarea', { rows: 1, value: text, spellcheck: true });
      seen.set(box, () => view.look(entry, n));
      box.setAttribute('aria-label', [id.replaceAll('/', ', '), list && `line ${n + 1}`].filter(Boolean).join(', '));
      box.addEventListener('focus', () => {
        for (const other of document.querySelectorAll('textarea.on')) other.classList.remove('on');
        box.classList.add('on');
        view.look(entry, n);
      });
      box.addEventListener('input', () => {
        const typed = plainer(box.value);
        if (typed.includes('\n')) {
          // Pasted in, most likely.
          const parts = typed.split(/\s*\n\s*/).filter(Boolean);
          if (list) return arrange(values().flatMap((v, i) => (i === n ? parts : [v])), n + parts.length - 1, parts.at(-1)?.length);
          box.value = parts.join(' ');
        } else if (typed !== box.value) {
          const at = box.selectionStart + typed.length - box.value.length;
          box.value = typed;
          box.setSelectionRange(at, at);
        }
        fit([box]);
        view.look(entry, n);
        save(values());
      });
      box.addEventListener('change', () => {
        if (box.value === box.value.trim()) return;
        box.value = box.value.trim();
        save(values());
      });
      box.addEventListener('keydown', (e) => {
        if (e.isComposing) return;
        const all = values();
        if (e.key === 'Enter') {
          e.preventDefault();
          if (list) arrange([...all.slice(0, n), box.value.slice(0, box.selectionStart).trimEnd(), box.value.slice(box.selectionEnd).trimStart(), ...all.slice(n + 1)], n + 1);
        } else if (e.key === 'Backspace' && !box.value && all.length > 1) {
          e.preventDefault();
          const to = Math.max(0, n - 1);
          const left = all.filter((_, i) => i !== n);
          arrange(left, to, left[to]!.length);
        }
      });
      return { box, wrong: el('p', { class: 'wrong' }) };
    });
    boxes.set(id, rows.map((r) => r.box));
    const swap = (a: number, b: number): void => {
      const all = values();
      [all[a], all[b]] = [all[b]!, all[a]!];
      arrange(all, b);
    };
    const tool = (sign: string, name: string, on: boolean, act: () => void): HTMLButtonElement => {
      const b = button(sign, act, '', on);
      b.title = name;
      b.setAttribute('aria-label', name);
      return b;
    };
    root.replaceChildren(label, ...(note && entry.note ? [el('p', { class: 'note' }, entry.note)] : []), ...rows.map((r, n) => el('div', { class: 'line-of' }, r.box, list && el('div', { class: 'order' },
      tool('\u2191', 'Move up', n > 0, () => swap(n, n - 1)), tool('\u2193', 'Move down', n < rows.length - 1, () => swap(n, n + 1)),
      tool('\u00d7', 'Remove this line', rows.length > 1, () => {
        const left = values().filter((_, i) => i !== n);
        arrange(left, Math.min(n, left.length - 1));
      })), r.wrong)), foot, asides, ...hints(id));
    if (root.isConnected) fit(rows.map((r) => r.box));
    if (focus >= 0) {
      rows[focus]!.box.focus();
      rows[focus]!.box.setSelectionRange(caret, caret);
    }
    if (root.isConnected) save(values());
    else tell();
  };
  arrange(linesOf(store.text(id)));
  return root;
}

function hints(id: string): HTMLElement[] {
  return Object.entries(filledIn(id)).map(([name, value]) => el('p', { class: 'note' }, `{${name}} is filled in by the game, for example with \u201c${value}\u201d${/[.!?]$/.test(String(value)) ? '' : '.'}`));
}

// ---------------------------------------------------------------- the page

const field = el('input', { class: 'find', type: 'search', placeholder: 'Find a word' });
field.setAttribute('aria-label', 'Find a word');
field.addEventListener('input', () => search());

function search(): void {
  const wanted = field.value.trim().toLowerCase();
  for (const section of page.querySelectorAll<HTMLElement>('.place')) {
    let first: HTMLTextAreaElement | undefined;
    for (const group of section.querySelectorAll<HTMLElement>('.group-of')) {
      const all = [...group.querySelectorAll('textarea')];
      const hit = all.find((t) => t.value.toLowerCase().includes(wanted)) ?? ((group.textContent ?? '').toLowerCase().includes(wanted) ? all[0] : undefined);
      group.hidden = !hit;
      first ??= hit;
    }
    section.hidden = !first;
    if (first) seen.get(first)!();
  }
  fit([...boxes.values()].flat().filter((t) => t.offsetParent));
}

function goTo(id: string): void {
  field.value = '';
  search();
  const n = Math.max(0, store.faults(id).findIndex(Boolean));
  const box = boxes.get(id)?.[n];
  box?.scrollIntoView({ block: 'center' });
  box?.focus({ preventScroll: true });
}

/** Everything in the order a player comes across it. */
function places(): Map<string, Entry[]> {
  const out = new Map<string, Entry[]>();
  const birds = store.entries.filter((e) => e.bird).sort((a, b) => a.bird!.height - b.bird!.height);
  const add = (e: Entry): void => {
    const place = e.id.split('/')[0]!;
    out.set(place, [...(out.get(place) ?? []), e]);
  };
  const words = store.entries.filter((e) => !e.bird);
  words.forEach((e, i) => {
    add(e);
    const place = e.id.split('/')[0]!;
    if (words[i + 1]?.id.startsWith(`${place}/`)) return;
    const climb = AFTER.indexOf(place);
    for (const b of birds.filter((x) => x.bird!.climb === climb)) add(b);
  });
  for (const b of birds) if (!out.get(b.id.split('/')[0]!)?.includes(b)) add(b);
  return out;
}

function show(): void {
  // Coming back from GitHub should not interrupt anybody.
  const active = document.activeElement;
  const typing = [...boxes].flatMap(([id, all]) => all.map((box, n) => ({ id, n, box }))).find((x) => x.box === active);
  const caret = typing?.box.selectionStart ?? 0;
  const scrolled = window.scrollY;

  boxes.clear();
  views = [];
  const jumps = el('nav', { class: 'jumps' });
  const sections = [...places()].map(([place, entries]) => {
    const view = new View(entries[0]!);
    views.push(view);
    const groups = new Map<string, Entry[]>();
    for (const e of entries) {
      const name = e.bird ? '' : e.id.split('/')[1]!;
      groups.set(name, [...(groups.get(name) ?? []), e]);
    }
    const words = el('div', { class: 'words' }, ...[...groups].flatMap(([name, all]) => {
      // Each bird is a thing of its own; the ways of saying one thing belong together.
      if (!name) return all.map((e) => el('div', { class: 'group-of' }, writing(e, view, true)));
      return [el('div', { class: 'group-of' }, el('h3', {}, name), all[0]!.note && el('p', { class: 'note' }, all[0]!.note),
        el('div', { class: all.length > 1 && all.every((e) => e.text.length < 30) ? 'short' : '' }, ...all.map((e, i) => writing(e, view, i > 0))))];
    }));
    view.look();
    const climb = entries[0]!.bird?.climb;
    const section = el('section', { class: climb === undefined ? 'place' : 'place birds' }, el('h2', {}, climb === undefined ? place : `${place}: birds along the way`), words, view.root);
    jumps.append(button(place, () => section.scrollIntoView({ behavior: 'smooth' }), 'link'));
    return section;
  });
  page.replaceChildren(el('main', { class: 'shop' },
    el('p', { class: 'intro' }, 'Everything a player can read. The pictures show the narrowest screen, which is where words run out of room first. The logo and the signs in the town are pictures themselves, so redraw those under ',
      el('a', { href: '../' }, 'Sprites'), '.'),
    field, jumps, store.lost ? el('p', { class: 'notice' }, store.lost) : null, ...sections));
  fit([...boxes.values()].flat());
  if (field.value) search();
  window.scrollTo(0, scrolled);
  const box = typing && boxes.get(typing.id)?.[typing.n];
  box?.focus({ preventScroll: true });
  box?.setSelectionRange(caret, caret);
  desk.showBar();
}

window.addEventListener('resize', () => fit([...boxes.values()].flat().filter((t) => t.offsetParent)));
show();
void desk.open(() => store.load(), 'Showing the words this page was built with.').then(show);

// Handy from the console, and how the browser tests look inside.
Object.assign(globalThis, { overEasyText: { store } });
