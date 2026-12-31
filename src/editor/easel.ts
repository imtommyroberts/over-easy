/** Where one sprite is drawn. */
import { BLACK, DIM, FAR, FILL, GLOW, LINE, MID, SKY, WHITE, YOLK } from '../engine/palette.ts';
import { CLEAR, Surface } from '../engine/surface.ts';
import { box, BOXES, fill, ledge, LEDGES, REPEATS, repaint, SPANS } from '../game/art/art.ts';
import type { BoxId, LedgeId, RepeatId, SpanId, SpriteId } from '../game/art/art.ts';
import { layerOf, LAYERS } from '../game/art/layers.ts';
import { drawGoose, drawStork } from '../game/art/birds.ts';
import { drawEgg, EGG_X, EGG_Y, restPose } from '../game/art/egg.ts';
import { written } from './format.ts';
import { css, el, paint, SCENES } from './paper.ts';
import { parts, title } from './store.ts';
import type { Store } from './store.ts';

const COLOURS = [
  [BLACK, 'Black', 'Always dark'], [WHITE, 'White', 'Always pale'], [YOLK, 'Yolk', 'The one accent colour'],
  [LINE, 'Line', 'Pale at night, dark by day'], [FILL, 'Fill', 'Inside solid things: dark at night, pale by day'],
  [MID, 'Mid', 'Quiet detail'], [DIM, 'Dim', 'Louder detail'], [FAR, 'Far', 'Things in the distance, barely there'],
  [GLOW, 'Glow', 'The sun, the moon and warm air'], [SKY, 'Sky', 'The same colour as the sky behind'],
] as const;

const TOOLS = [
  ['pencil', 'Pencil', 'B'], ['eraser', 'Eraser', 'E'], ['line', 'Line', 'L'], ['fill', 'Fill', 'G'], ['pick', 'Pick colour', 'I'], ['move', 'Move', 'V'],
] as const;
type Tool = (typeof TOOLS)[number][0];

const BIGGEST = 220;

const CRACKED = ['First', 'Second', 'Third', 'Fourth', 'Fifth'];

/** Kept from one sprite to the next. */
const hand = { tool: 'pencil' as Tool, colour: BLACK as number, brush: 1, mirror: false, grid: true, scene: 0 };

interface Spot {
  x: number;
  y: number;
}

export class Easel {
  readonly root: HTMLElement;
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
  private strip = el('div', { class: 'strip' });
  private buttons = el('div', { class: 'actions' });
  private notice = el('p', { class: 'notice' });
  private cell = 10;
  private hover: Spot | null = null;
  private stroke: { from: Spot; last: Spot; before: Surface; colour: number } | null = null;
  private changed: () => void;
  private send: () => void;
  private frame = 0;
  private gone = new AbortController();

  constructor(store: Store, id: string, changed: () => void, send: () => void) {
    this.store = store;
    this.id = id;
    this.s = store.surface(id);
    this.changed = changed;
    this.send = send;
    const { category, name, pose } = parts(id);
    const note = store.entry(id)?.note;
    const layerName = LAYERS.find((l) => l.key === layerOf(id))?.name;
    this.root = el('main', { class: 'studio' },
      el('div', { class: 'studio-head' },
        el('div', {}, el('a', { class: 'back', href: '#' }, '\u2190 All sprites'), el('h1', {}, name, el('span', {}, pose)), el('p', { class: 'note' }, [[note || category, layerName && `${layerName} layer`].filter(Boolean).join(note ? ' ' : ', '), id in LEDGES && 'The pink line is where feet go.'].filter(Boolean).join(id in LEDGES && !note ? '. ' : ' '))),
        this.buttons),
      this.notice,
      el('div', { class: 'desk' }, this.bench, this.stage, this.side),
      this.strip);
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
    for (const e of this.store.entries) repaint(e.id as SpriteId, this.store.surface(e.id));
    this.furnish();
    this.refresh();
    this.fit();
    const tick = (now: number): void => {
      if (this.gone.signal.aborted) return;
      if (Math.floor(now / 90) !== this.frame) {
        this.frame = Math.floor(now / 90);
        this.preview();
      }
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
    const h = Math.max(260, window.innerHeight - this.stage.getBoundingClientRect().top - window.scrollY - 190);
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

  /** Poses that follow on from one another, such as Running 1 to 4. */
  private frames(): string[] {
    const stem = this.id.replace(/ \d+$/, '');
    return stem === this.id ? [this.id] : this.store.entries.map((e) => e.id).filter((id) => id.replace(/ \d+$/, '') === stem);
  }

  /** How it looks in use. The egg and the big flyers are put together by the game's own code. */
  private preview(): void {
    const { category, name, pose } = parts(this.id);
    const t = this.frame * 0.09;
    let s = this.s;
    const { id } = this;
    if (category === 'The egg' && name !== 'Broken shell') {
      const eyes = name === 'Eyes' ? (pose.toLowerCase() as 'open' | 'shut' | 'wide' | 'dizzy') : 'open';
      const legs = name !== 'Legs' ? 'stand' : pose.startsWith('Running') ? 'run' : pose.startsWith('Falling') ? 'fall' : pose === 'Jumping' ? 'rise' : pose === 'Holding on' ? 'grip' : pose === 'Splat' ? 'splat' : 'stand';
      s = drawEgg({ ...restPose(), eyes, legs, stride: (this.frame % 4) * (Math.PI / 4), lean: legs === 'run' ? 1.5 : 0, cracks: name === 'Crack' ? CRACKED.indexOf(pose) + 1 : 0, ...(legs === 'splat' ? { sx: 1.5, sy: 0.58 } : {}) });
    } else if (category === 'Birds in flight') s = name === 'Stork' ? drawStork(t * 6, pose === 'Sling') : drawGoose(t * 6);
    else if (this.id in LEDGES) {
      // Somebody standing on it, at a few of the widths it might have to be.
      const [base, below] = LEDGES[id as LedgeId];
      const w = base + [0, 6, 0, -6][Math.floor(this.frame / 12) % 4]!;
      const wide = this.s.w + 10;
      const tall = this.s.h + 22;
      s = new Surface(wide, tall);
      const y = tall - below;
      const front = new Surface(wide, tall);
      ledge(s, id as LedgeId, (wide - w) / 2, y, w, false, front, name === 'Cloud' ? 1 : 9);
      s.blit(drawEgg(restPose()), wide / 2 - EGG_X - 1, y - EGG_Y - 1);
      if (['Branch', 'Cloud'].includes(name)) s.blit(front, 0, 0);
    } else if (id in SPANS) {
      const [base, below] = SPANS[id as SpanId];
      const w = base + [0, 6, 0, -6][Math.floor(this.frame / 12) % 4]! * Math.max(1, Math.round(base / 50));
      s = new Surface(this.s.w + 24, this.s.h + 4);
      ledge(s, id as SpanId, (s.w - w) / 2, s.h - 2 - below, w);
    } else if (id in REPEATS) {
      const way = REPEATS[id as RepeatId];
      const times = (n: number): number => n * Math.max(2, Math.ceil(48 / n));
      s = new Surface(way === 'up' ? this.s.w : times(this.s.w), way === 'across' ? this.s.h : times(this.s.h));
      fill(s, id as RepeatId, 0, 0, s.w, s.h);
    } else if (id in BOXES) {
      s = new Surface(66, 40);
      const w = [64, 46, 30][Math.floor(this.frame / 12) % 3]!;
      box(s, id as BoxId, (66 - w) / 2, 1, w, [38, 26, 18][Math.floor(this.frame / 12) % 3]!);
    } else if (category === 'Lettering') {
      // Among its neighbours, spaced as they are in the game.
      const kin = this.store.entries.map((e) => e.id).filter((e) => e.startsWith(`${category}/${name}/`));
      const from = Math.max(0, Math.min(kin.length - 7, kin.indexOf(id) - 3));
      const near = kin.slice(from, from + 7).map((e) => this.store.surface(e));
      s = new Surface(near.reduce((n, a) => n + a.w + 1, -1), Math.max(...near.map((a) => a.h)));
      let x = 0;
      for (const a of near) {
        s.blit(a, x, s.h - a.h);
        x += a.w + 1;
      }
    } else {
      const all = this.frames();
      if (all.length > 1) s = this.store.surface(all[this.frame % all.length]!);
    }
    const scene = SCENES[hand.scene]!;
    paint(this.look, s, scene);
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
    this.sizes();
    const { category, name } = parts(id);
    const kin = store.entries.filter((e) => e.id.startsWith(`${category}/${name}/`));
    this.strip.replaceChildren(...(kin.length < 2 ? [] : kin.map((e) => {
      const c = el('canvas', { class: 'pixels' });
      const a = store.surface(e.id);
      paint(c, a);
      c.style.width = `${a.w * Math.max(0.4, Math.min(3, Math.floor(Math.min(80 / a.w, 56 / a.h))))}px`;
      const link = el('a', { href: `#${encodeURIComponent(e.id)}`, class: e.id === id ? 'here' : '', title: title(e.id) }, el('span', { class: 'thumb' }, c), parts(e.id).pose);
      if (e.id === id) link.setAttribute('aria-current', 'page');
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

