import { sprite } from '../engine/sprite.ts';
import { layerOf, LAYERS } from '../game/art/layers.ts';
import type { LayerKey } from '../game/art/layers.ts';
import { Easel } from './easel.ts';
import { el, paint } from './paper.ts';
import { button, Publisher } from './publish.ts';
import { parts, Store } from './store.ts';

const store = new Store();
const page = document.querySelector<HTMLElement>('#page')!;
let easel: Easel | null = null;
let loaded = false;
let scrolled = 0;
/** Only the sprites made for this layer, or all of them. */
let only: LayerKey | null = null;

const desk = new Publisher(store, {
  things: (n) => `${n} redrawn sprite${n === 1 ? '' : 's'}`,
  waiting: () => store.waiting.size,
  unsaved: (line) => {
    const n = store.edited.length;
    if (n && !easel) line(`${n} edited sprite${n === 1 ? ' is' : 's are'} saved in this browser only.`, button(n === 1 ? 'Push change' : `Push all ${n}`, () => void push(store.edited), 'main'));
  },
  after: () => (easel ? easel.refresh() : show()),
});
const push = (ids: string[]): Promise<void> => desk.push(() => store.push(ids));

// ---------------------------------------------------------------- all the sprites

function shelf(): HTMLElement {
  const main = el('main', { class: 'shop' });
  const edited = new Set(store.edited);
  const entries = store.entries.filter((e) => !only || layerOf(e.id) === only);
  const categories = [...new Set(entries.map((e) => parts(e.id).category))];
  // Poses of the same thing are shown at the same size.
  const size = new Map<string, number>();
  const kin = (id: string): string => id.slice(0, id.lastIndexOf('/'));
  for (const e of store.entries) {
    const a = store.surface(e.id);
    size.set(kin(e.id), Math.min(size.get(kin(e.id)) ?? 6, 132 / a.w, 132 / a.h));
  }
  const layers = el('div', { class: 'layers' }, 'Layer', ...[{ key: null, name: 'All', about: '' }, ...LAYERS].map(({ key, name, about }) => {
    const b = button(name, () => {
      only = key;
      show();
    });
    b.title = about;
    b.setAttribute('aria-pressed', String(only === key));
    return b;
  }), el('span', {}, LAYERS.find((l) => l.key === only)?.about ?? ''));
  // Ways down a long page.
  const jumps = el('nav', { class: 'jumps' });
  main.append(layers, jumps);
  for (const category of categories) {
    const grid = el('div', { class: 'grid' });
    for (const e of entries.filter((x) => parts(x.id).category === category)) {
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
    easel = new Easel(store, id, () => desk.showBar(), () => void push([id]));
    page.replaceChildren(easel.root);
    window.scrollTo(0, 0);
    easel.open();
    document.title = `${parts(id).name}: ${parts(id).pose} \u2013 Over Easy sprites`;
  } else {
    page.replaceChildren(shelf());
    window.scrollTo(0, scrolled);
    document.title = 'Over Easy sprites';
  }
  desk.showBar();
}

// ---------------------------------------------------------------- opening the page

window.addEventListener('hashchange', show);
show();
void desk.open(() => store.load(), 'Showing the sprites this page was built with.').then(() => {
  loaded = true;
  show();
});
