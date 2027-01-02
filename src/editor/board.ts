/** The desk a climb is edited on: pieces to add on the left, the climb itself, and what is picked on the right. */
import { coloursOf } from '../game/palettes.ts';
import { buildLevel, CLIMBS } from '../game/level/index.ts';
import { FIELD } from '../game/level/types.ts';
import type { Level } from '../game/level/types.ts';
import { isThing, KINDS, layerOfThing, LONGEST, newThing, plain, readClimb, SIDE_ROOM, writeClimb } from '../game/level/things.ts';
import type { Box, Field, Group, Line, Thing } from '../game/level/things.ts';
import { REPEATS } from '../game/art/art.ts';
import { layerOf, layersNow } from '../game/art/layers.ts';
import type { LayerKey } from '../game/art/layers.ts';
import { SPRITES } from '../game/art/sprites.ts';
import { trunkAt } from '../game/paint/tree.ts';
import { clamp } from '../engine/math.ts';
import { el, paint } from './paper.ts';
import { ABOVE, boxOf, drawClimb, drawThing, PAD } from './picture.ts';
import { ask, button } from './publish.ts';

const GROUPS: readonly Group[] = ['Ledges', 'Ledges that move', 'Dangers', 'Air', 'Birds', 'Decoration'];
/** How near a wall, in pixels, before a dragged piece jumps to it. */
const MAGNET = 5;
/** About the furthest a running jump goes, up and across. README.md says why it is not quite the most. */
const REACH = { up: 40, across: 45 };
/** The climbs with nothing in them but the trunk. */
const BARE = buildLevel(CLIMBS.map(() => []));
/** Pictures that are pieces of the page around the game, not of the world. */
const NOT_SCENERY = /^(Interface|Lettering|Effects)\//;
const CATEGORIES = ['The woods', 'The town', 'The sky'];
/** Layers being shown. Kept from one climb to the next. */
const shown = new Set<LayerKey>(layersNow().map((l) => l.key));

interface Drag {
  /** What is moving, and where each one started. */
  moving: { t: Thing; x: number; h: number }[];
  main: Thing;
  /** Where on the level the pointer went down. */
  x: number;
  h: number;
  moved: boolean;
  /** A grip on one side: the piece is being made wider, not moved. */
  grip: -1 | 0 | 1;
  w: number;
  /** Just taken off the shelf, and not on the level yet. */
  fresh: boolean;
}

const copy = (t: Thing): Thing => ({ look: t.look, n: { ...t.n }, s: { ...t.s } });

export class Board {
  readonly root: HTMLElement;
  lines: Line[];
  /** While somebody is playing, keys are theirs. */
  asleep = false;

  private readonly climb: number;
  private readonly all: Line[][];
  private readonly changed: (text: string) => void;
  private readonly over = new AbortController();
  private readonly canvas = el('canvas', {});
  private readonly marks = el('div', {});
  private readonly field = el('div', { class: 'field' }, this.canvas, this.marks);
  private readonly scroller = el('div', { class: 'scroller' }, this.field);
  private readonly layers = el('div', { class: 'layers' });
  private readonly panel = el('div', { class: 'panel' });
  private zoom = 2;
  private picked = new Set<Thing>();
  private hover: Thing | null = null;
  private drag: Drag | null = null;
  private pointer = { x: 0, y: 0 };
  private due = 0;
  private past: string[] = [];
  private future: string[] = [];
  private text: string;
  /** The last small change, so that holding an arrow key down is undone in one go. */
  private lastNudge = 0;

  constructor(climb: number, all: Line[][], changed: (text: string) => void) {
    this.climb = climb;
    this.all = all;
    this.lines = all[climb]!;
    this.text = writeClimb(this.lines);
    this.changed = changed;
    this.root = el('div', { class: 'board' }, this.shelf(), el('div', { class: 'view' }, this.layers, this.scroller), this.panel);
    this.offerLayers();
  }

  // ---------------------------------------------------------------- opening and closing

  open(height: number | null): void {
    const opt = { signal: this.over.signal };
    this.canvas.addEventListener('pointerdown', (e) => this.press(e), opt);
    this.canvas.addEventListener('pointermove', (e) => this.point(e), opt);
    this.canvas.addEventListener('pointerleave', () => this.aim(null), opt);
    // On a touch screen a drag scrolls the climb, unless it starts on the piece that is picked.
    this.canvas.addEventListener('touchstart', (e) => {
      const p = e.touches[0]!;
      const t = this.under(this.at(p.clientX, p.clientY));
      if (t && this.picked.has(t)) e.preventDefault();
    }, { ...opt, passive: false });
    window.addEventListener('pointermove', (e) => this.move(e), opt);
    window.addEventListener('pointerup', () => this.drop(), opt);
    window.addEventListener('pointercancel', () => this.drop(), opt);
    window.addEventListener('keydown', (e) => this.key(e), opt);
    const watcher = new ResizeObserver(() => this.fit());
    watcher.observe(this.scroller);
    this.over.signal.addEventListener('abort', () => watcher.disconnect());
    this.fit();
    this.draw();
    this.describe();
    this.look(height ?? 0);
  }

  close(): void {
    this.over.abort();
    cancelAnimationFrame(this.due);
  }

  private get tall(): number {
    return CLIMBS[this.climb]!.height;
  }

  private fit(): void {
    const was = this.height;
    const z = clamp(Math.floor((this.scroller.clientWidth || 700) / (FIELD + PAD * 2)), 1, 4);
    if (z === this.zoom && this.canvas.style.width) return;
    this.zoom = z;
    this.canvas.style.width = `${(FIELD + PAD * 2) * z}px`;
    this.field.style.width = this.canvas.style.width;
    if (this.canvas.height > 200) {
      this.mark();
      this.look(was);
    }
  }

  /** The height in the middle of what can be seen. */
  get height(): number {
    return this.tall + ABOVE - (this.scroller.scrollTop + this.scroller.clientHeight / 2) / this.zoom;
  }
  look(h: number): void {
    this.scroller.scrollTop = (this.tall + ABOVE - h) * this.zoom - this.scroller.clientHeight / 2;
  }

  /** Where to start playing: on what is picked, or else the lowest thing in view that holds still. */
  start(): { level: Level; from: number } {
    const level = buildLevel(this.all);
    const sec = level.sections[this.climb]!;
    const floor = level.plats.find((p) => p.look === 'floor' && p.y === sec.floor)!;
    const one = [...this.picked].find((t) => 'w' in t.n);
    if (one) {
      const p = level.plats.find((q) => q.section === this.climb && q.look === one.look && q.x === one.n.x && q.y === sec.floor - one.n.h!);
      if (p) return { level, from: p.id };
    }
    const bottom = this.height - this.scroller.clientHeight / 2 / this.zoom;
    if (bottom < 10) return { level, from: floor.id };
    const seen = level.plats.filter((p) => p.section === this.climb && p.kind === 'still' && p.look !== 'edge' && p.look !== 'floor' && p.h < 60 && sec.floor - p.y > bottom + 10);
    return { level, from: seen.length ? seen.reduce((a, b) => (b.y > a.y ? b : a)).id : floor.id };
  }

  // ---------------------------------------------------------------- layers

  /** A switch for each layer. What is hidden cannot be picked either. */
  private offerLayers(): void {
    this.layers.replaceChildren('Layers', ...layersNow().map(({ key, name, about }) => {
      const b = button(name, () => {
        if (!shown.delete(key)) shown.add(key);
        this.picked = new Set([...this.picked].filter((t) => shown.has(layerOfThing(t))));
        this.hover = null;
        this.offerLayers();
        this.draw();
        this.describe();
      });
      b.title = about;
      b.setAttribute('aria-pressed', String(shown.has(key)));
      return b;
    }));
  }
  /** Something that has just been added, or moved to another layer, should be seen. */
  private reveal(): void {
    for (const t of this.picked) shown.add(layerOfThing(t));
    this.offerLayers();
  }

  // ---------------------------------------------------------------- pieces to add

  private shelf(): HTMLElement {
    const out = el('div', { class: 'shelf' });
    for (const group of GROUPS) {
      const kinds = [...KINDS.values()].filter((k) => k.group === group && (k.climb < 0 || k.climb === this.climb));
      if (!kinds.length) continue;
      const pieces = el('div', { class: 'pieces' });
      for (const k of kinds) {
        if (k.look === 'decor') {
          pieces.append(...layersNow().map((l) => this.scenery(l.key, l.name)));
          continue;
        }
        const b = this.piece(newThing(k.look), k.name);
        this.offer(b, k.look);
        pieces.append(b);
      }
      out.append(el('h2', {}, group), pieces);
    }
    return out;
  }

  /** Adds a sprite of the player's choice to one layer. */
  private scenery(layer: LayerKey, name: string): HTMLButtonElement {
    const make = (art: string): Thing => {
      const t = newThing('decor');
      t.s.art = art;
      if (layer !== 'gameplay') t.s.layer = layer;
      return t;
    };
    const made = Object.keys(SPRITES).filter((id) => id.startsWith(`${CATEGORIES[this.climb]!}/`) && layerOf(id) === layer);
    const sample = layer === 'gameplay' ? newThing('decor').s.art! : made.filter((id) => !(id in REPEATS)).at(-1) ?? made.at(-1);
    const b = this.piece(make(sample ?? newThing('decor').s.art!), `${name}\u2026`);
    b.addEventListener('click', () => this.chooseSprite((art) => this.addInView(make(art)), layer));
    return b;
  }

  private piece(t: Thing, name: string): HTMLButtonElement {
    const s = drawThing(t, this.climb);
    const canvas = el('canvas', { class: 'pixels' });
    paint(canvas, s);
    const z = Math.min(3, 92 / s.w, 70 / s.h);
    canvas.style.width = `${s.w * (z >= 1 ? Math.floor(z) : z)}px`;
    return el('button', { type: 'button', class: 'piece' }, el('span', { class: 'box' }, canvas), name);
  }

  /** Click to add it in the middle of the view, or drag it to where it should go. */
  private offer(b: HTMLButtonElement, look: string): void {
    let from: { x: number; y: number } | null = null;
    b.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'touch') from = { x: e.clientX, y: e.clientY };
      b.releasePointerCapture(e.pointerId);
    });
    b.addEventListener('dragstart', (e) => e.preventDefault());
    window.addEventListener('pointermove', (e) => {
      if (!from || Math.hypot(e.clientX - from.x, e.clientY - from.y) < 6) return;
      from = null;
      const t = this.fresh(look);
      this.drag = { moving: [{ t, x: 0, h: 0 }], main: t, x: 0, h: 0, moved: false, grip: 0, w: 0, fresh: true };
      this.move(e);
    }, { signal: this.over.signal });
    window.addEventListener('pointerup', () => (from = null), { signal: this.over.signal });
    b.addEventListener('click', () => this.addInView(this.fresh(look)));
  }

  private fresh(look: string): Thing {
    const t = newThing(look);
    if ('seed' in t.n) t.n.seed = Math.floor(Math.random() * 1000);
    return t;
  }

  private addInView(t: Thing): void {
    this.centre(t, FIELD / 2, this.height);
    this.lines.push(t);
    this.picked = new Set([t]);
    this.reveal();
    this.commit();
  }

  /** Put the middle of a thing at a spot, as far as it is allowed to go there. */
  private centre(t: Thing, x: number, h: number): void {
    const b = boxOf(t);
    if ('x' in t.n) this.put(t, Math.round(t.n.x! + x - (b.x + b.w / 2)), t.n.h!);
    this.put(t, t.n.x ?? 0, Math.round(t.n.h! + h - (b.top - b.tall / 2)));
  }

  private chooseSprite(then: (id: string) => void, layer: LayerKey): void {
    const box = el('dialog', { class: 'wide' });
    const inside = el('div', {});
    const ids = Object.keys(SPRITES).filter((id) => !NOT_SCENERY.test(id));
    // Those that belong in this climb first, and the player last.
    const own = CATEGORIES[this.climb]!;
    const rank = (c: string): number => (c === own ? 0 : c === 'The bird' ? 2 : 1);
    const { name: layerName } = layersNow().find((l) => l.key === layer)!;
    const categories = [...new Set(ids.map((id) => id.split('/')[0]!))].sort((a, b) => rank(a) - rank(b));
    // What was made for this layer, and then everything else, since anything can go anywhere.
    const sort = (made: boolean): { heading: string; some: string[] }[] => categories.map((c) => ({
      heading: made ? `${c}, made for ${layer === 'gameplay' ? '' : 'the '}${layerName.toLowerCase()}` : `${c}, made for other layers`,
      some: ids.filter((id) => id.startsWith(`${c}/`) && (layerOf(id) === layer) === made),
    }));
    for (const { heading, some } of [...sort(true), ...sort(false)]) {
      if (!some.length) continue;
      const pieces = el('div', { class: 'pieces' });
      for (const id of some) {
        const t = newThing('decor');
        t.s.art = id;
        const [, name, pose] = id.split('/');
        const b = this.piece(t, `${name}, ${pose!.toLowerCase()}`);
        b.addEventListener('click', () => {
          box.close();
          then(id);
        });
        pieces.append(b);
      }
      inside.append(el('h2', {}, heading), pieces);
    }
    ask(box, el('div', { class: 'actions' }, button('Cancel', () => box.close())), el('h1', {}, 'Choose a sprite'),
      el('p', { class: 'note' }, 'Decorations are only for looking at. The player goes straight past them.'), inside);
  }

  // ---------------------------------------------------------------- pointing and dragging

  private at(clientX: number, clientY: number): { x: number; h: number } {
    const r = this.canvas.getBoundingClientRect();
    return { x: (clientX - r.left) / this.zoom - PAD, h: this.tall + ABOVE - (clientY - r.top) / this.zoom };
  }

  /** The smallest thing under a point, so that what sits on a ledge can be reached. */
  private under({ x, h }: { x: number; h: number }): Thing | null {
    let best: Thing | null = null;
    let least = Infinity;
    for (const t of this.lines) {
      if (!isThing(t) || !shown.has(layerOfThing(t))) continue;
      const b = boxOf(t);
      const slack = 3;
      if (x < b.x - slack || x > b.x + b.w + slack || h > b.top + slack || h < b.top - b.tall - slack) continue;
      const size = b.w * b.tall * (this.picked.has(t) ? 0.5 : 1);
      if (size >= least) continue;
      best = t;
      least = size;
    }
    return best;
  }

  private aim(t: Thing | null): void {
    if (t === this.hover) return;
    this.hover = t;
    this.canvas.className = t ? 'over' : '';
    this.mark();
  }
  private point(e: PointerEvent): void {
    if (!this.drag && e.pointerType === 'mouse') this.aim(this.under(this.at(e.clientX, e.clientY)));
  }

  private press(e: PointerEvent): void {
    if (e.button) return;
    (document.activeElement as HTMLElement | null)?.blur();
    const p = this.at(e.clientX, e.clientY);
    const t = this.under(p);
    const known = !!t && this.picked.has(t);
    if (e.shiftKey && t) {
      if (known) this.picked.delete(t);
      else this.picked.add(t);
    } else if (!known) this.picked = new Set(t ? [t] : []);
    this.mark();
    this.describe();
    if (!t || !this.picked.has(t) || (e.pointerType === 'touch' && !known)) return;
    const going = new Set(this.picked);
    if (!e.altKey) for (const q of this.picked) for (const r of this.riders(q)) going.add(r);
    this.drag = { moving: [...going].map((q) => ({ t: q, x: q.n.x ?? 0, h: q.n.h! })), main: t, ...p, moved: false, grip: 0, w: 0, fresh: false };
  }

  /** Whatever stands on a ledge goes where it goes. */
  private riders(ledge: Thing): Thing[] {
    if (!KINDS.get(ledge.look)!.firm) return [];
    return this.lines.filter(isThing).filter((t) => {
      const { foot } = KINDS.get(t.look)!;
      if (!foot || t === ledge || Math.abs(foot(t) - ledge.n.h!) > 2) return false;
      const b = boxOf(t);
      const mid = b.x + b.w / 2;
      return mid >= ledge.n.x! - 2 && mid <= ledge.n.x! + ledge.n.w! + 2;
    });
  }

  private move(e: { clientX: number; clientY: number }): void {
    const d = this.drag;
    if (!d) return;
    this.pointer = { x: e.clientX, y: e.clientY };
    const p = this.at(e.clientX, e.clientY);
    if (d.fresh) {
      const r = this.scroller.getBoundingClientRect();
      const inside = e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom;
      if (!d.moved && !inside) return;
      if (!d.moved) {
        this.centre(d.main, p.x, p.h);
        this.lines.push(d.main);
        this.picked = new Set([d.main]);
        this.reveal();
        Object.assign(d, p, { moved: true, fresh: false, moving: [{ t: d.main, x: d.main.n.x ?? 0, h: d.main.n.h! }] });
        this.describe();
      }
    }
    if (!d.moved && Math.hypot(p.x - d.x, p.h - d.h) * this.zoom < 4) return;
    d.moved = true;
    this.canvas.className = 'held';
    if (d.grip) this.widen(d, p.x - d.x);
    else {
      const start = d.moving.find((m) => m.t === d.main)!;
      let x = Math.round(start.x + p.x - d.x);
      if ('x' in d.main.n) x = this.magnet(d.main, x);
      const [dx, dh] = [x - start.x, Math.round(p.h - d.h)];
      for (const m of d.moving) this.put(m.t, m.x + dx, m.h + dh);
    }
    this.soon();
  }

  /** Pull the rooted end of a piece to a wall it could grow from. */
  private magnet(t: Thing, x: number): number {
    const w = t.n.w ?? 0;
    const trunk = trunkAt(BARE, BARE.sections[this.climb]!.floor - t.n.h!);
    const walls = [0, FIELD, Math.round(trunk.x - trunk.w / 2), Math.round(trunk.x + trunk.w / 2)];
    for (const q of this.lines) if (isThing(q) && q !== t && q.look === 'limb') walls.push(q.n.x!, q.n.x! + q.n.w!);
    const ends = t.look === 'cuckoo' ? [0] : t.s.side === 'r' ? [w] : t.s.side === 'l' ? [0] : [0, w];
    let best = x;
    let least = MAGNET + 1;
    for (const wall of walls) for (const end of ends) {
      const d = Math.abs(x + end - wall);
      if (d < least) {
        least = d;
        best = wall - end;
      }
    }
    return best;
  }

  /** Set where something is, within the climb. */
  private put(t: Thing, x: number, h: number): void {
    if (t.look === 'decor') t.n.x = clamp(x, -SIDE_ROOM, FIELD + SIDE_ROOM);
    else if ('x' in t.n) t.n.x = clamp(x, 0, FIELD - (t.n.w ?? 0));
    // Below what it needs to stand clear of the floor, and above that, short of the finish.
    t.n.h = clamp(h, t.look === 'decor' ? -SIDE_ROOM : Math.max(0, t.look in { acorn: 1, feathers: 1 } ? t.n.drop! : t.n.tall && !('force' in t.n) && t.look !== 'updraft' ? t.n.tall : 0), this.tall - 10 - (t.look === 'updraft' || t.look === 'gust' ? t.n.tall! : 0));
  }

  private widen(d: Drag, by: number): void {
    const { t, x } = d.moving[0]!;
    const f = KINDS.get(t.look)!.fields.find((q) => q.key === 'w')!;
    const right = x + d.w;
    const w = clamp(Math.round(d.w + by * d.grip), f.min, Math.min(f.max, d.grip > 0 ? FIELD - x : right));
    t.n.w = w;
    if (d.grip < 0) t.n.x = right - w;
  }

  private drop(): void {
    const d = this.drag;
    this.drag = null;
    if (!d || !d.moved) return;
    this.canvas.className = '';
    this.commit();
  }

  // ---------------------------------------------------------------- keys

  private key(e: KeyboardEvent): void {
    if (this.asleep || document.querySelector('dialog')) return;
    if (e.target instanceof HTMLElement && e.target.matches('input, select, textarea')) return;
    const mod = e.metaKey || e.ctrlKey;
    const step = e.shiftKey ? 8 : 1;
    const nudge = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] }[e.key];
    if (mod && e.key.toLowerCase() === 'z') e.shiftKey ? this.redo() : this.undo();
    else if (mod && e.key.toLowerCase() === 'y') this.redo();
    else if (mod && e.key.toLowerCase() === 'd') this.duplicate();
    else if (mod) return;
    else if (e.key === 'Escape') this.pick([]);
    else if (!this.picked.size) return;
    else if (e.key === 'Delete' || e.key === 'Backspace') this.remove();
    else if (nudge) {
      for (const t of this.picked) this.put(t, (t.n.x ?? 0) + nudge[0]!, t.n.h! + nudge[1]!);
      this.commit(true);
    } else return;
    e.preventDefault();
  }

  // ---------------------------------------------------------------- changing the climb

  private pick(things: Thing[]): void {
    this.picked = new Set(things);
    this.mark();
    this.describe();
  }

  private remove(): void {
    this.lines = this.lines.filter((l) => !isThing(l) || !this.picked.has(l));
    this.picked.clear();
    this.hover = null;
    this.commit();
  }

  private duplicate(): void {
    const twins = [...this.picked].map((t) => {
      const c = copy(t);
      this.put(c, (c.n.x ?? 0) + 12, c.n.h! + 16);
      return c;
    });
    this.lines.push(...twins);
    this.picked = new Set(twins);
    this.commit();
  }

  /** Something has changed: draw it, keep it, and make it possible to go back. */
  private commit(small = false): void {
    const now = writeClimb(this.lines);
    if (now !== this.text) {
      const t = performance.now();
      if (!small || t - this.lastNudge > 700) this.past.push(this.text);
      this.lastNudge = small ? t : 0;
      this.future = [];
      this.text = now;
    }
    this.draw();
    this.describe();
    this.changed(now);
  }

  get canUndo(): boolean {
    return this.past.length > 0;
  }
  get canRedo(): boolean {
    return this.future.length > 0;
  }
  undo(): void {
    this.travel(this.past, this.future);
  }
  redo(): void {
    this.travel(this.future, this.past);
  }
  private travel(from: string[], to: string[]): void {
    const text = from.pop();
    if (text === undefined || this.drag) return;
    to.push(this.text);
    this.text = text;
    this.lines = readClimb(text, this.climb);
    this.picked.clear();
    this.hover = null;
    this.lastNudge = 0;
    this.draw();
    this.describe();
    this.changed(text);
  }

  // ---------------------------------------------------------------- drawing

  /** Draw again before the next frame, however many times it is asked for. */
  private soon(): void {
    if (this.due) return;
    this.due = requestAnimationFrame(() => {
      this.due = 0;
      this.draw();
      if (this.drag) this.describe();
      // Holding something at the edge of the view scrolls on.
      if (!this.drag) return;
      const r = this.scroller.getBoundingClientRect();
      const { x, y } = this.pointer;
      const push = Math.max(0, y - (r.bottom - 36)) - Math.max(0, r.top + 36 - y);
      if (!push || this.drag.grip || this.drag.fresh) return;
      const was = this.scroller.scrollTop;
      this.scroller.scrollTop += clamp(push, -36, 36) / 3;
      if (this.scroller.scrollTop !== was) this.move({ clientX: x, clientY: y });
    });
  }

  private draw(): void {
    this.all[this.climb] = this.lines;
    const s = drawClimb(this.all, this.climb, shown);
    if (this.canvas.width !== s.w || this.canvas.height !== s.h) {
      this.canvas.width = s.w;
      this.canvas.height = s.h;
    }
    const g = this.canvas.getContext('2d')!;
    const image = g.createImageData(s.w, s.h);
    const px = new Uint32Array(image.data.buffer);
    const colours = coloursOf(this.climb);
    for (let k = 0; k < px.length; k++) px[k] = colours[s.data[k]!] || colours[0]!;
    g.putImageData(image, 0, 0);
    this.mark();
  }

  private place(mark: HTMLElement, b: Box): HTMLElement {
    const z = this.zoom;
    Object.assign(mark.style, { left: `${(b.x + PAD) * z}px`, top: `${(this.tall + ABOVE - b.top) * z}px`, width: `${b.w * z}px`, height: `${b.tall * z}px` });
    return mark;
  }

  /** Outlines, grips and how far a jump would go, on top of the picture. */
  private mark(): void {
    const out: HTMLElement[] = [];
    for (let h = 0; h <= this.tall; h += 100) {
      const tick = el('span', { class: 'tick' }, String(h));
      tick.style.top = `${(this.tall + ABOVE - h) * this.zoom - 5}px`;
      out.push(tick);
    }
    if (this.hover && !this.picked.has(this.hover)) out.push(this.place(el('div', { class: 'mark hint' }), boxOf(this.hover)));
    for (const t of this.picked) out.push(this.place(el('div', { class: 'mark picked' }), boxOf(t)));
    const [one] = this.picked;
    if (one && this.picked.size === 1 && 'w' in one.n && one.n.h !== undefined) {
      if (['Ledges', 'Ledges that move'].includes(KINDS.get(one.look)!.group)) {
        const throws = one.look === 'bucket' ? 0 : one.n.rise;
        const up = throws ? throws - 4 : REACH.up;
        const [x0, x1] = [Math.max(0, one.n.x! - REACH.across), Math.min(FIELD, one.n.x! + one.n.w! + REACH.across)];
        out.unshift(this.place(el('div', { class: 'mark reach' }), { x: x0, top: one.n.h + up, w: x1 - x0, tall: up }));
      }
      const b = boxOf(one);
      for (const grip of [-1, 1] as const) {
        const g = this.place(el('div', { class: 'grip' }), { x: grip < 0 ? b.x : b.x + b.w, top: b.top + 2, w: 0, tall: Math.min(b.tall, 26) + 4 });
        g.style.width = '';
        g.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          e.stopPropagation();
          this.drag = { moving: [{ t: one, x: one.n.x!, h: one.n.h! }], main: one, ...this.at(e.clientX, e.clientY), moved: false, grip, w: one.n.w!, fresh: false };
        });
        out.push(g);
      }
    }
    this.marks.replaceChildren(...out);
  }

  // ---------------------------------------------------------------- what is picked

  private describe(): void {
    const things = [...this.picked];
    const actions = el('div', { class: 'actions' }, button('Duplicate', () => this.duplicate()), button('Delete', () => this.remove()));
    if (!things.length) {
      const n = this.lines.filter(isThing).length;
      this.panel.replaceChildren(el('h1', {}, CLIMBS[this.climb]!.name), el('p', { class: 'note' }, `${n} pieces, ${this.tall} high. The number down the side is the height.`),
        el('ul', {}, ...[
          'Click a piece to pick it, and drag to move it.', 'Whatever stands on a ledge moves with it. Hold Alt to leave it behind.', 'Shift and click picks several.',
          'Arrow keys nudge by one pixel, or eight with Shift.', 'Drag a new piece in from the left, or click it.', 'The dashed box around a ledge is how far a jump from it goes.',
          'The buttons above the climb show and hide its layers. What is hidden cannot be picked.',
          'Things in the other layers slide past at their own speed. They are shown where they will be when that height is in the middle of the screen.',
          'The great trunk stays where it is. Thick limbs can be kicked off, and two that face each other can be climbed between.',
        ].map((x) => el('li', {}, x))));
      return;
    }
    if (things.length > 1) {
      this.panel.replaceChildren(el('h1', {}, `${things.length} pieces`), el('p', { class: 'note' }, 'Drag any one of them to move them all.'), actions);
      return;
    }
    const t = things[0]!;
    const kind = KINDS.get(t.look)!;
    this.panel.replaceChildren(el('h1', {}, kind.name), ...kind.fields.map((f) => this.control(t, f)), actions);
  }

  private control(t: Thing, f: Field): HTMLElement {
    const number = typeof f.start === 'number';
    if (f.key === 'art') {
      const [, name, pose] = t.s.art!.split('/');
      return el('p', {}, `${name}, ${pose!.toLowerCase()} `, button('Change', () => this.chooseSprite((id) => {
        t.s.art = id;
        this.commit();
      }, layerOfThing(t)), 'link'));
    }
    const now = number ? t.n[f.key]! : t.s[f.key]!;
    const input = f.options
      ? el('select', {}, ...f.options.map(([v, label]) => el('option', { value: String(v), selected: v === now }, label)))
      : number
        ? el('input', { type: 'number', min: String(f.min), max: String(f.max), step: String(f.step), value: String(now) })
        : el('textarea', { rows: 3, maxLength: LONGEST, value: String(now) });
    input.addEventListener('change', () => {
      if (!number) {
        t.s[f.key] = f.options ? input.value : plain(input.value);
        this.reveal();
      } else {
        const v = Number(input.value);
        if (input.value !== '' && Number.isFinite(v)) t.n[f.key] = clamp(Math.round(v / f.step) * f.step, f.min, f.max);
        this.put(t, t.n.x ?? 0, t.n.h!);
        if ('open' in t.n) t.n.open = Math.min(t.n.open!, t.n.period!);
      }
      this.commit();
    });
    return el('label', { class: number || f.options?.every(([, label]) => label.length < 12) ? '' : 'tall' }, f.label, input);
  }
}
