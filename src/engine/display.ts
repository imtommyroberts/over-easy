import { colourize } from './frame.ts';
import type { Layer, Tint } from './frame.ts';
import type { Surface } from './surface.ts';

interface Plate {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  image: ImageData;
  px: Uint32Array;
}

/** Fewest game pixels we are willing to show each way, and the most that have been painted. */
const MIN_H = 215;
export const MIN_W = 230;
const MAX_W = 636;
/** Wide enough to see from wall to wall. Worth smaller pixels, as long as they are still easy to see. */
const FULL_W = 328;
const SMALLEST = 1.9;

/**
 * Puts layers on a real canvas. Every game pixel is a whole number of screen pixels, but layers may
 * sit at fractions of a game pixel, so scrolling glides instead of ticking along the grid.
 */
export class Display {
  readonly canvas: HTMLCanvasElement;
  scale = 1;
  view = { w: 384, h: 240 };
  private ctx: CanvasRenderingContext2D;
  private window = { w: 0, h: 0 };
  private plates = new Map<Surface, Plate>();

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false })!;
  }

  /** The size of picture to keep to, with whole pixels and a border, or null to fill the window. */
  fixed: { w: number; h: number } | null = null;

  /** Fit the window. Returns true if the view changed. */
  fit(): boolean {
    const dpr = window.devicePixelRatio || 1;
    const w = Math.max(1, Math.round(window.innerWidth * dpr));
    const h = Math.max(1, Math.round(window.innerHeight * dpr));
    if (this.window.w === w && this.window.h === h) return false;
    this.window = { w, h };
    if (this.fixed) return this.frame(w, h, dpr, this.fixed);
    this.canvas.width = w;
    this.canvas.height = h;
    const whole = (v: number, least: number): number => (v >= least * 2 ? Math.floor(v / least) : Math.max(1, v / least));
    let s = Math.min(whole(h, MIN_H), whole(w, MIN_W));
    if (w / s > MAX_W) s = Math.ceil(w / MAX_W);
    if (w / s < FULL_W) {
      const smaller = Math.floor(w / FULL_W);
      if (smaller >= SMALLEST * dpr) s = smaller;
    }
    this.scale = s;
    this.view = { w: w / s, h: h / s };
    this.plates.clear();
    return true;
  }

  /** The biggest picture of a fixed size that fits. A phone held upright gets a taller one, or there would be no room for thumbs. */
  private frame(w: number, h: number, dpr: number, size: { w: number; h: number }): boolean {
    const whole = (v: number): number => (v >= 1 ? Math.floor(v) : v);
    const upright = h > w * 1.2;
    const s = whole(upright ? w / size.w : Math.min(w / size.w, h / size.h));
    this.scale = s;
    this.view = upright ? { w: w / s, h: h / s } : { ...size };
    this.canvas.width = Math.round(this.view.w * s);
    this.canvas.height = Math.round(this.view.h * s);
    this.canvas.style.width = `${this.canvas.width / dpr}px`;
    this.canvas.style.height = `${this.canvas.height / dpr}px`;
    this.plates.clear();
    return true;
  }

  private plate(s: Surface): Plate {
    let p = this.plates.get(s);
    if (!p) {
      const canvas = document.createElement('canvas');
      canvas.width = s.w;
      canvas.height = s.h;
      const ctx = canvas.getContext('2d')!;
      const image = ctx.createImageData(s.w, s.h);
      p = { canvas, ctx, image, px: new Uint32Array(image.data.buffer) };
      this.plates.set(s, p);
    }
    return p;
  }

  present(layers: readonly Layer[], tint: Tint): void {
    const { ctx, scale } = this;
    ctx.imageSmoothingEnabled = false;
    for (const l of layers) {
      const p = this.plate(l.s);
      colourize(l, tint, p.px);
      p.ctx.putImageData(p.image, 0, 0);
      ctx.drawImage(p.canvas, Math.round(l.x * scale), Math.round(l.y * scale), Math.round(l.s.w * scale), Math.round(l.s.h * scale));
    }
  }
}
