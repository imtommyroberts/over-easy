import { repaint } from '../game/art/art.ts';
import type { SpriteId } from '../game/art/art.ts';
import { layerOf, layersNow } from '../game/art/layers.ts';
import { style } from '../game/art/style.ts';
import type { LayerKey } from '../game/art/layers.ts';
import { Easel } from './easel.ts';
import { reel, showing, thingOf } from './motion.ts';
import type { Still } from './motion.ts';
import { el, magnify, pale, paint } from './paper.ts';
import { button, Publisher } from './publish.ts';
import { parts, Store } from './store.ts';

/** What the page is called when no sprite is open. */
const TITLE = document.title;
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

/** The overview's moving pictures. Each starts at a different moment, so that they do not all blink together. */
interface Player {
  canvas: HTMLCanvasElement;
  film: Still[];
  ahead: number;
  now: number;
  edged: boolean;
}
let playing: Player[] = [];

function play(ms: number): void {
  requestAnimationFrame(play);
  for (const p of playing) {
    const now = showing(p.film, ms / 1000 + p.ahead);
    if (now === p.now) continue;
    // Out of sight, only the first picture is needed.
    const r = p.canvas.getBoundingClientRect();
    if (p.now >= 0 && (r.bottom < 0 || r.top > window.innerHeight)) continue;
    p.now = now;
    paint(p.canvas, p.film[now]!.art, undefined, p.edged);
  }
}

function shelf(): HTMLElement {
  playing = [];
  const main = el('main', { class: 'shop' });
  const edited = new Set(store.edited);
  const entries = store.entries.filter((e) => !only || layerOf(e.id) === only);
  const categories = [...new Set(entries.map((e) => parts(e.id).category))];
  const layers = el('div', { class: 'layers' }, 'Layer', ...[{ key: null, name: 'All', about: '' }, ...layersNow()].map(({ key, name, about }) => {
    const b = button(name, () => {
      only = key;
      show();
    });
    b.title = about;
    b.setAttribute('aria-pressed', String(only === key));
    return b;
  }), el('span', {}, layersNow().find((l) => l.key === only)?.about ?? ''));
  const up = style.bits === 8 ? '' : '../';
  const styles = el('div', { class: 'layers' }, 'Style', ...([8, 16, 32] as const).map((bits) => {
    const a = el('a', { href: `${up}${bits === 8 ? '' : `${bits}-bit/`}` || '#' }, `${bits}-bit`);
    if (bits === style.bits) a.setAttribute('aria-current', 'true');
    return a;
  }), el('span', {}, style.bits === 8 ? 'The real game.' : 'The first climb only, at its own address.'));
  // Ways down a long page.
  const jumps = el('nav', { class: 'jumps' });
  main.append(styles, layers, jumps);
  for (const category of categories) {
    const grid = el('div', { class: 'grid' });
    const mine = entries.filter((e) => parts(e.id).category === category).map((e) => e.id);
    for (const thing of new Set(mine.map(thingOf))) {
      const poses = mine.filter((id) => thingOf(id) === thing);
      const film = reel(poses);
      const { w, h } = film[0]!.art;
      const canvas = el('canvas', { class: 'pixels' });
      canvas.style.width = `${w * magnify(w, h)}px`;
      playing.push({ canvas, film, ahead: playing.length * 0.7, now: -1, edged: pale(film[0]!.art) });
      const tag = poses.some((id) => edited.has(id)) ? 'Edited' : poses.some((id) => store.waiting.has(id)) ? 'In pull request' : '';
      const count = poses.length < 2 ? '' : `${poses.length} drawings`;
      grid.append(el('a', { class: 'card', href: `#${encodeURIComponent(only ? poses[0]! : thing)}` },
        el('span', { class: 'box' }, canvas, tag && el('span', { class: 'tag' }, tag)),
        el('span', { class: 'name' }, parts(thing).name), el('span', { class: 'pose' }, count)));
    }
    const section = el('section', {}, el('h2', {}, category), grid);
    jumps.append(button(category, () => section.scrollIntoView({ behavior: 'smooth' }), 'link'));
    main.append(section);
  }
  return main;
}

function show(): void {
  const asked = decodeURIComponent(location.hash.slice(1));
  // A sprite opens on its first pose, and so does a link to a pose that has gone.
  const id = store.entry(asked)?.id ?? store.entries.find((e) => asked && thingOf(e.id) === thingOf(asked))?.id;
  if (easel) easel.close();
  else if (page.firstChild) scrolled = window.scrollY;
  const before = easel?.thing;
  const from = window.scrollY;
  easel = null;
  playing = [];
  for (const e of store.entries) repaint(e.id as SpriteId, store.surface(e.id));
  if (id) {
    if (!loaded) return page.replaceChildren(el('main', { class: 'studio' }, el('p', { class: 'note' }, 'Fetching the latest sprites\u2026')));
    easel = new Easel(store, id, () => desk.showBar(), () => void push([id]));
    page.replaceChildren(easel.root);
    easel.open();
    // Going from frame to frame keeps the sheet where it is, unless the drawing would be out of sight.
    window.scrollTo(0, before === easel.thing && from < 360 ? from : 0);
    document.title = `${parts(id).name}: ${parts(id).pose} \u2013 ${TITLE}`;
  } else {
    page.replaceChildren(shelf());
    window.scrollTo(0, scrolled);
    document.title = TITLE;
  }
  desk.showBar();
}

// ---------------------------------------------------------------- opening the page

window.addEventListener('hashchange', show);
show();
requestAnimationFrame(play);
void desk.open(() => store.load(), 'Showing the sprites this page was built with.').then(() => {
  loaded = true;
  show();
});
