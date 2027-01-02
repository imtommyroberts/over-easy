/** Where one sprite is drawn. */
import * as slot from '../engine/palette.ts';
import { CLEAR, Surface } from '../engine/surface.ts';
import { LEDGES, repaint } from '../game/art/art.ts';
import type { LedgeId, SpriteId } from '../game/art/art.ts';
import { layerOf, layersNow } from '../game/art/layers.ts';
import { broken, style } from '../game/art/style.ts';
import { written } from './format.ts';
import { inUse, showing, thingOf } from './motion.ts';
import type { Still } from './motion.ts';
import { css, el, magnify, pale, paint, SCENES } from './paper.ts';
import { parts, title } from './store.ts';
import type { Store } from './store.ts';

/** Every colour, in ramps from dark to light. The number keys pick the first ten. */
/** The colours of an old style, by the sets that can be used together. */
const inSets = (): (readonly [number, string, string])[] => {
  const all = new Map<number, string[]>([[slot.BLACK, []]]);
  for (const [name, letters] of Object.entries(style.sets)) for (const ch of letters) all.set(slot.LETTERS[ch]!, [...(all.get(slot.LETTERS[ch]!) ?? []), name]);
  return [...all].map(([c, names]) => [c, names[0] ?? 'Black', names.length ? `Goes with: ${names.join('; ')}` : 'Goes with everything'] as const);
};
const COLOURS: readonly (readonly [slot: number, label: string, about: string])[] = style.sets && Object.keys(style.sets).length ? inSets() : [
  [slot.BLACK, 'Outline', 'One pixel round everything that can be touched'],
  ...([[slot.WHITE_3, 'deep shade'], [slot.WHITE_2, 'shade'], [slot.WHITE_1, 'half shade'], [slot.WHITE, 'lit']] as const).map(([c, how]) => [c, 'White', how] as const),
  ...([[slot.RUST, 'deep shade'], [slot.ORANGE, 'shade'], [slot.YOLK, 'base'], [slot.YOLK_LIGHT, 'lit']] as const).map(([c, how]) => [c, 'Yolk', how] as const),
  ...([[slot.WINE, 'shade'], [slot.RED, 'base'], [slot.PINK, 'lit']] as const).map(([c, how]) => [c, 'Red', how] as const),
  ...([[slot.NAVY, 'shade'], [slot.BLUE, 'base'], [slot.ICE, 'lit']] as const).map(([c, how]) => [c, 'Blue', how] as const),
  ...([['Wood', slot.WOOD], ['Leaf', slot.LEAF], ['Stone', slot.STONE], ['Trunk', slot.TRUNK]] as const)
    .flatMap(([name, ramp]) => ramp.map((c, i) => [c, name, `${i + 1} of ${ramp.length}, dark to light`] as const)),
  [slot.MID, 'Mid ground', 'Shapes a long way off'], [slot.DIM, 'Mid ground, lit', 'Their lit edges'], [slot.FAR, 'Backdrop', 'Shapes further off still'],
  [slot.GLOW, 'Glow', 'The sun, the moon and the stars'], [slot.SKY, 'Sky', 'Changes down the screen in the game'],
];

const TOOLS = [
  ['pencil', 'Pencil', 'B'], ['eraser', 'Eraser', 'E'], ['line', 'Line', 'L'], ['fill', 'Fill', 'G'], ['pick', 'Pick colour', 'I'], ['move', 'Move', 'V'],
] as const;
type Tool = (typeof TOOLS)[number][0];

const BIGGEST = 220;

/** Kept from one sprite to the next. */
const hand = { tool: 'pencil' as Tool, colour: slot.BLACK as number, brush: 1, mirror: false, grid: true, scene: 0 };

interface Spot {
  x: number;
  y: number;
}

export class Easel {
  readonly root: HTMLElement;
  readonly thing: string;
  private store: Store;
  private id: string;
  private s: Surface;
  private past: Surface[] = [];
  private future: Surface[] = [];
  private canvas = el('canvas', { class: 'easel-canvas' });
  private stage = el('div', { class: 'stage' }, this.canvas);
  private look = el('canvas', { class: 'pixels' });
  private lookBox = el('div', { class: 'look' }, this.look);
  private side = el('div', { class: 'side' });
  private bench = el('div', { class: 'bench' });
  private sheet = el('nav', { class: 'sheet' });
  /** Every pose of this sprite, in order. */
  private kin: string[];
  private film: Still[] | null = null;
  private seen = '';
  private buttons = el('div', { class: 'actions' });
  private notice = el('p', { class: 'notice' });
  private cell = 10;
  private hover: Spot | null = null;
  private stroke: { from: Spot; last: Spot; before: Surface; colour: number } | null = null;
  private changed: () => void;
  private send: () => void;
  private gone = new AbortController();

  constructor(store: Store, id: string, changed: () => void, send: () => void) {
    this.store = store;
    this.id = id;
    this.thing = thingOf(id);
    this.s = store.surface(id);
    this.kin = store.entries.map((e) => e.id).filter((e) => thingOf(e) === this.thing);
    this.changed = changed;
    this.send = send;
    const { category, name, pose } = parts(id);
    const note = store.entry(id)?.note;
    const layerName = layersNow().find((l) => l.key === layerOf(id))?.name;
    this.root = el('main', { class: 'studio' },
      el('div', { class: 'studio-head' },
        el('div', {}, el('a', { class: 'back', href: '#' }, '\u2190 All sprites'), el('h1', {}, name, el('span', {}, pose)), el('p', { class: 'note' }, [[note || category, layerName && `${layerName} layer`].filter(Boolean).join(note ? ' ' : ', '), id in LEDGES && 'The pink line is where feet go.'].filter(Boolean).join(id in LEDGES && !note ? '. ' : ' '))),
        this.buttons),
      this.notice,
      el('div', { class: 'desk' }, this.bench, el('div', { class: 'middle' }, this.stage, this.sheet), this.side));
    this.sheet.setAttribute('aria-label', 'Sprite sheet');
    const { signal } = this.gone;
    this.canvas.addEventListener('pointerdown', (e) => this.down(e), { signal });
    this.canvas.addEventListener('pointermove', (e) => this.drag(e), { signal });
    this.canvas.addEventListener('pointerup', () => this.up(), { signal });
    this.canvas.addEventListener('pointercancel', () => this.up(), { signal });
    this.canvas.addEventListener('pointerleave', () => {
      this.hover = null;
      this.draw();
    }, { signal });
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault(), { signal });
    window.addEventListener('keydown', (e) => this.key(e), { signal });
    window.addEventListener('resize', () => this.fit(), { signal });
  }

  /** Call once the root is on the page. */
  open(): void {
    this.furnish();
    this.refresh();
    this.fit();
    const tick = (): void => {
      if (this.gone.signal.aborted) return;
      this.preview();
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
  close(): void {
    this.up();
    this.gone.abort();
  }

  // ------------------------------------------------------------------ changing the picture

  private keep(before: Surface): void {
    if (before.w === this.s.w && before.h === this.s.h && before.data.every((c, i) => c === this.s.data[i])) return;
    this.past.push(before);
    if (this.past.length > 300) this.past.shift();
    this.future = [];
    this.saved();
  }
  private saved(): void {
    this.store.edit(this.id, written(this.s));
    repaint(this.id as SpriteId, this.s);
    this.film = null;
    this.seen = '';
    this.refresh();
    this.changed();
  }
  private step(from: Surface[], to: Surface[]): void {
    const s = from.pop();
    if (!s || this.stroke) return void (s && from.push(s));
    to.push(this.s);
    this.s = s;
    this.saved();
    this.fit();
  }
  private revert(): void {
    const before = this.s;
    this.store.forget(this.id);
    this.s = this.store.surface(this.id);
    this.keep(before);
    this.fit();
  }

  /** More or less room. Width is shared between the sides and height is added at the top, so it stays put. */
  private resize(dw: number, dh: number): void {
    const next = new Surface(this.s.w + dw, this.s.h + dh);
    next.blit(this.s, dw / 2, dh);
    const before = this.s;
    this.s = next;
    this.keep(before);
    this.fit();
  }
  /** Whether that much can come off without losing anything. */
  private roomy(dw: number, dh: number): boolean {
    const { s } = this;
    if (s.w - dw * 2 < 1 || s.h - dh < 1) return false;
    for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
      if ((x < dw || x >= s.w - dw || y < dh) && s.data[y * s.w + x] !== CLEAR) return false;
    }
    return true;
  }

  private dab(x: number, y: number, c: number): void {
    const o = Math.floor((hand.brush - 1) / 2);
    this.s.rect(x - o, y - o, hand.brush, hand.brush, c);
    if (hand.mirror) this.s.rect(this.s.w - (x - o) - hand.brush, y - o, hand.brush, hand.brush, c);
  }
  private run(a: Spot, b: Spot, c: number): void {
    const n = Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y), 1);
    for (let i = 0; i <= n; i++) this.dab(Math.round(a.x + ((b.x - a.x) * i) / n), Math.round(a.y + ((b.y - a.y) * i) / n), c);
  }
  private flood(x: number, y: number, c: number): void {
    const { s } = this;
    const was = s.get(x, y);
    if (was === c) return;
    const todo = [[x, y]];
    while (todo.length) {
      const [i, j] = todo.pop() as [number, number];
      if (i < 0 || j < 0 || i >= s.w || j >= s.h || s.get(i, j) !== was) continue;
      s.set(i, j, c);
      todo.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]);
    }
  }

  // ------------------------------------------------------------------ pointer and keys

  private at(e: PointerEvent): Spot {
    const r = this.canvas.getBoundingClientRect();
    return { x: Math.floor(((e.clientX - r.left) / r.width) * this.s.w), y: Math.floor(((e.clientY - r.top) / r.height) * this.s.h) };
  }

  private down(e: PointerEvent): void {
    if (this.stroke || (e.button !== 0 && e.button !== 2)) return;
    e.preventDefault();
    this.canvas.setPointerCapture(e.pointerId);
    const p = this.at(e);
    if (hand.tool === 'pick' || e.altKey) {
      const c = this.s.get(p.x, p.y);
      if (c === CLEAR) hand.tool = 'eraser';
      else {
        hand.colour = c;
        hand.tool = 'pencil';
      }
      return this.furnish();
    }
    const colour = hand.tool === 'eraser' || e.button === 2 ? CLEAR : hand.colour;
    this.stroke = { from: p, last: p, before: this.s, colour };
    this.s = this.copy(this.s);
    if (hand.tool === 'fill') {
      this.flood(p.x, p.y, colour);
      const twin = this.s.w - 1 - p.x;
      if (hand.mirror && this.stroke.before.get(twin, p.y) === this.stroke.before.get(p.x, p.y)) this.flood(twin, p.y, colour);
    } else if (hand.tool !== 'move') this.dab(p.x, p.y, colour);
    this.draw();
  }

  private drag(e: PointerEvent): void {
    const p = this.at(e);
    this.hover = p;
    const k = this.stroke;
    if (k && (p.x !== k.last.x || p.y !== k.last.y)) {
      if (hand.tool === 'move') {
        this.s = new Surface(k.before.w, k.before.h);
        this.s.blit(k.before, p.x - k.from.x, p.y - k.from.y);
      } else if (hand.tool === 'line') {
        this.s = this.copy(k.before);
        this.run(k.from, p, k.colour);
      } else if (hand.tool !== 'fill') {
        // The browser reports fewer places than a quick hand passes through.
        this.run(k.last, p, k.colour);
      }
      k.last = p;
    }
    this.draw();
  }

  private up(): void {
    const k = this.stroke;
    this.stroke = null;
    if (k) this.keep(k.before);
  }

  private key(e: KeyboardEvent): void {
    if (document.querySelector('dialog[open]') || (e.target as HTMLElement).tagName === 'INPUT') return;
    const k = e.key.toLowerCase();
    if ((e.metaKey || e.ctrlKey) && (k === 'z' || k === 'y')) {
      e.preventDefault();
      if (k === 'y' || e.shiftKey) this.step(this.future, this.past);
      else this.step(this.past, this.future);
      return;
    }
    if (e.metaKey || e.ctrlKey || e.altKey || this.stroke) return;
    const tool = TOOLS.find((t) => t[2].toLowerCase() === k);
    const colour = /^\d$/.test(k) ? COLOURS[(Number(k) + 9) % 10] : undefined;
    if (tool) hand.tool = tool[0];
    else if (colour) this.take(colour[0]);
    else if (k === 'm') hand.mirror = !hand.mirror;
    else return;
    this.furnish();
  }
  private take(colour: number): void {
    hand.colour = colour;
    if (['eraser', 'pick', 'move'].includes(hand.tool)) hand.tool = 'pencil';
  }

  // ------------------------------------------------------------------ drawing the page

  private copy(s: Surface): Surface {
    const c = new Surface(s.w, s.h);
    c.data.set(s.data);
    return c;
  }

  /** Whole pixels per dot, as big as there is room for. */
  private fit(): void {
    const { s } = this;
    const w = this.stage.clientWidth - 2;
    const h = Math.max(260, window.innerHeight - this.stage.getBoundingClientRect().top - window.scrollY - 290);
    const each = Math.min(w / s.w, h / s.h, 44);
    this.cell = each >= 1 ? Math.floor(each) : each;
    const ratio = Math.max(1, Math.round(window.devicePixelRatio || 1));
    this.canvas.width = Math.round(s.w * this.cell * ratio);
    this.canvas.height = Math.round(s.h * this.cell * ratio);
    this.canvas.style.width = `${s.w * this.cell}px`;
    this.canvas.style.height = `${s.h * this.cell}px`;
    this.draw();
  }

  private draw(): void {
    const { s, canvas } = this;
    const g = canvas.getContext('2d')!;
    const scene = SCENES[hand.scene]!;
    const z = canvas.width / s.w;
    const edge = (i: number): number => Math.round(i * z);
    const box = (x: number, y: number, w = 1, h = 1): void => g.fillRect(edge(x), edge(y), edge(x + w) - edge(x), edge(y + h) - edge(y));
    g.fillStyle = css(scene.colours, 0);
    g.fillRect(0, 0, canvas.width, canvas.height);
    // Clear dots are chequered, so that they are never mistaken for white ones.
    g.fillStyle = hand.scene === 0 ? '#e9e9e9' : 'rgb(128 128 128 / 16%)';
    const half = z / 2;
    for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
      if (s.data[y * s.w + x] !== CLEAR) continue;
      g.fillRect(edge(x), edge(y), Math.round(half), Math.round(half));
      g.fillRect(edge(x) + Math.round(half), edge(y) + Math.round(half), edge(x + 1) - edge(x) - Math.round(half), edge(y + 1) - edge(y) - Math.round(half));
    }
    for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
      const c = s.data[y * s.w + x]!;
      if (c === CLEAR) continue;
      g.fillStyle = css(scene.colours, c);
      box(x, y);
    }
    if (hand.grid && this.cell >= 7) {
      g.fillStyle = 'rgb(128 128 128 / 26%)';
      for (let x = 1; x < s.w; x++) g.fillRect(edge(x), 0, 1, canvas.height);
      for (let y = 1; y < s.h; y++) g.fillRect(0, edge(y), canvas.width, 1);
    }
    if (this.id in LEDGES) {
      // Where feet go.
      g.fillStyle = '#e0457b';
      const y = edge(s.h - LEDGES[this.id as LedgeId][1]);
      for (let x = 0; x < canvas.width; x += 12) g.fillRect(x, y - 1, 7, 2);
    }
    if (hand.mirror) {
      g.fillStyle = '#2f6bff';
      g.fillRect(Math.round(canvas.width / 2) - 1, 0, 2, canvas.height);
    }
    const h = this.hover;
    if (h && hand.tool !== 'move' && h.x >= 0 && h.y >= 0 && h.x < s.w && h.y < s.h) {
      const wide = ['pencil', 'eraser', 'line'].includes(hand.tool) ? hand.brush : 1;
      const o = Math.floor((wide - 1) / 2);
      const ring = (x: number): void => {
        for (const [c, inset] of [['#ffffff', 0.5], ['#2f6bff', 1.5]] as const) {
          g.strokeStyle = c;
          g.strokeRect(edge(x) + inset, edge(h.y - o) + inset, edge(x + wide) - edge(x) - inset * 2, edge(h.y - o + wide) - edge(h.y - o) - inset * 2);
        }
      };
      ring(h.x - o);
      if (hand.mirror) ring(s.w - (h.x - o) - wide);
    }
  }

  /** How it looks in use. */
  private preview(): void {
    const scene = SCENES[hand.scene]!;
    this.film ??= inUse(this.id, this.kin);
    const now = showing(this.film, performance.now() / 1000);
    const look = `${now} ${hand.scene}`;
    if (this.seen === look) return;
    this.seen = look;
    const s = this.film[now]!.art;
    paint(this.look, s, scene, pale(this.film[0]!.art));
    const z = Math.max(1, Math.min(4, Math.floor(Math.min(200 / s.w, 150 / s.h))));
    this.look.style.width = `${s.w * Math.min(z, 224 / s.w, 164 / s.h)}px`;
    this.lookBox.style.background = css(scene.colours, 0);
  }

  /** Undo, revert, push: whatever depends on what has been changed. */
  refresh(): void {
    const { store, id } = this;
    const dirty = store.edited.includes(id);
    const button = (label: string, on: boolean, act: () => void, look = ''): HTMLButtonElement => {
      const b = el('button', { type: 'button', class: look, disabled: !on }, label);
      b.addEventListener('click', act);
      return b;
    };
    this.buttons.replaceChildren(
      button('Undo', !!this.past.length, () => this.step(this.past, this.future)),
      button('Redo', !!this.future.length, () => this.step(this.future, this.past)),
      button('Discard edit', dirty, () => this.revert()),
      button('Push change', dirty, this.send, 'main'),
    );
    this.notice.replaceChildren();
    if (store.overtaken(id)) {
      this.notice.append('This sprite has changed on GitHub since you started. Pushing replaces it with yours. ', button('Use the one on GitHub', true, () => this.revert(), 'link'));
    }
    const wrong = broken(this.s);
    if (wrong.length) {
      this.notice.append(style.tile
        ? `${wrong.length === 1 ? 'One 8x8 square mixes' : `${wrong.length} of the 8x8 squares mix`} colours from different sets, which the machine could not do. The first starts ${wrong[0]!.x} across and ${wrong[0]!.y} down. It will still work.`
        : 'This mixes colours from different sets, which the machine could not do. It will still work.');
    }
    this.sizes();
    const all = this.kin.map((e) => store.surface(e));
    const z = magnify(Math.max(...all.map((a) => a.w)), Math.max(...all.map((a) => a.h)));
    this.sheet.replaceChildren(...(all.length < 2 ? [] : all.map((a, i) => {
      const e = this.kin[i]!;
      const c = el('canvas', { class: 'pixels' });
      paint(c, a);
      c.style.width = `${a.w * z}px`;
      const tag = store.edited.includes(e) ? 'Edited' : store.waiting.has(e) ? 'In pull request' : '';
      const link = el('a', { href: `#${encodeURIComponent(e)}`, class: 'frame', title: title(e) },
        el('span', { class: 'box' }, c, el('b', {}, String(i + 1)), tag && el('span', { class: 'tag' }, tag)), parts(e).pose);
      if (e === id) link.setAttribute('aria-current', 'true');
      return link;
    })));
  }

  private room = el('div', { class: 'sizes' });
  private sizes(): void {
    const { s } = this;
    const pair = (label: string, value: number, less: () => void, more: () => void, can: boolean, by: number): HTMLElement => {
      const minus = el('button', { type: 'button', disabled: !can, title: can ? '' : 'There is drawing in the way' }, '\u2212');
      const plus = el('button', { type: 'button', disabled: value + by > BIGGEST }, '+');
      minus.setAttribute('aria-label', `Less ${label.toLowerCase()}`);
      plus.setAttribute('aria-label', `More ${label.toLowerCase()}`);
      minus.addEventListener('click', less);
      plus.addEventListener('click', more);
      return el('div', { class: 'size' }, el('span', {}, label), minus, el('output', {}, String(value)), plus);
    };
    this.room.replaceChildren(
      pair('Width', s.w, () => this.resize(-2, 0), () => this.resize(2, 0), this.roomy(1, 0), 2),
      pair('Height', s.h, () => this.resize(0, -1), () => this.resize(0, 1), this.roomy(0, 1), 1),
    );
  }

  /** Tools, colours and options. */
  private furnish(): void {
    const pressed = (b: HTMLButtonElement, on: boolean, act: () => void): HTMLButtonElement => {
      b.type = 'button';
      b.setAttribute('aria-pressed', String(on));
      b.addEventListener('click', () => {
        act();
        this.furnish();
      });
      return b;
    };
    const scene = SCENES[hand.scene]!;
    this.bench.replaceChildren(
      el('div', { class: 'group tools' }, ...TOOLS.map(([tool, label, key]) => pressed(el('button', { title: `${label} (${key})` }, label, el('kbd', {}, key)), hand.tool === tool, () => (hand.tool = tool)))),
      el('div', { class: 'group' }, el('h2', {}, 'Brush'), el('div', { class: 'row' }, ...[1, 2, 3].map((n) => pressed(el('button', { title: `${n} wide` }, String(n)), hand.brush === n, () => (hand.brush = n))))),
      el('div', { class: 'group' },
        pressed(el('button', { title: 'Draw on both sides at once (M)' }, 'Mirror', el('kbd', {}, 'M')), hand.mirror, () => (hand.mirror = !hand.mirror)),
        pressed(el('button', {}, 'Grid'), hand.grid, () => (hand.grid = !hand.grid))),
    );
    const drawing = !['eraser', 'pick', 'move'].includes(hand.tool);
    this.side.replaceChildren(
      el('div', { class: 'group' }, el('h2', {}, 'Colour'), el('div', { class: 'colours' }, ...COLOURS.map(([slot, label, about], i) => {
        const chip = el('i', {});
        chip.style.background = css(scene.colours, slot);
        return pressed(el('button', { title: `${about} (${(i + 1) % 10})` }, chip, label), drawing && hand.colour === slot, () => this.take(slot));
      }))),
      el('div', { class: 'group' }, el('h2', {}, 'Colours as seen in'), el('div', { class: 'row' }, ...SCENES.map((p, i) => pressed(el('button', {}, p.name), hand.scene === i, () => (hand.scene = i))))),
      el('div', { class: 'group' }, el('h2', {}, 'In the game'), this.lookBox),
      el('div', { class: 'group' }, el('h2', {}, 'Canvas'), this.room),
    );
    this.preview();
    this.draw();
  }
}

