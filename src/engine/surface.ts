/**
 * A software framebuffer of palette indices.
 *
 * Nothing in the game draws RGB. Everything draws an index, and the index becomes a colour only
 * when the frame is presented. That is what lets a whole section change colour in an expanding ring.
 *
 * There are no lines or circles here on purpose: pictures are sprites, so that they can be redrawn in the
 * editor. See `src/game/art/art.ts` for the ways to place them.
 *
 * `ox`/`oy` translate every drawing call, so painters can work in world coordinates.
 */
export const CLEAR = 255;

export interface BlitOptions {
  flip?: boolean;
  /** Replace source indices: `remap[index]`. */
  remap?: Uint8Array;
  /** Draw every opaque pixel in this one index. */
  solid?: number;
}

export class Surface {
  readonly w: number;
  readonly h: number;
  readonly data: Uint8Array;
  ox = 0;
  oy = 0;

  constructor(w: number, h: number, fill: number = CLEAR) {
    this.w = Math.max(1, Math.ceil(w));
    this.h = Math.max(1, Math.ceil(h));
    this.data = new Uint8Array(this.w * this.h).fill(fill);
  }

  at(ox: number, oy: number): this {
    this.ox = Math.round(ox);
    this.oy = Math.round(oy);
    return this;
  }

  clear(c: number = CLEAR): void {
    this.data.fill(c);
  }

  get(x: number, y: number): number {
    const px = Math.floor(x) + this.ox;
    const py = Math.floor(y) + this.oy;
    if (px < 0 || py < 0 || px >= this.w || py >= this.h) return CLEAR;
    return this.data[py * this.w + px]!;
  }

  set(x: number, y: number, c: number): void {
    const px = Math.floor(x) + this.ox;
    const py = Math.floor(y) + this.oy;
    if (px < 0 || py < 0 || px >= this.w || py >= this.h) return;
    this.data[py * this.w + px] = c;
  }

  rect(x: number, y: number, w: number, h: number, c: number): void {
    const x0 = Math.max(0, Math.round(x) + this.ox);
    const y0 = Math.max(0, Math.round(y) + this.oy);
    const x1 = Math.min(this.w, Math.round(x + w) + this.ox);
    const y1 = Math.min(this.h, Math.round(y + h) + this.oy);
    if (x1 <= x0) return;
    for (let py = y0; py < y1; py++) this.data.fill(c, py * this.w + x0, py * this.w + x1);
  }

  blit(src: Surface, x: number, y: number, opt: BlitOptions = {}): void {
    const dx = Math.round(x) + this.ox;
    const dy = Math.round(y) + this.oy;
    const { flip = false, remap, solid } = opt;
    const x0 = Math.max(0, -dx);
    const x1 = Math.min(src.w, this.w - dx);
    const y0 = Math.max(0, -dy);
    const y1 = Math.min(src.h, this.h - dy);
    for (let sy = y0; sy < y1; sy++) {
      const row = sy * src.w;
      let out = (dy + sy) * this.w + dx + x0;
      for (let sx = x0; sx < x1; sx++, out++) {
        const c = src.data[row + (flip ? src.w - 1 - sx : sx)]!;
        if (c === CLEAR) continue;
        this.data[out] = solid ?? (remap ? remap[c]! : c);
      }
    }
  }

  /** Overwrite this surface with a same-sized window of `src` whose top-left is (sx, sy). */
  window(src: Surface, sx: number, sy: number, empty: number = CLEAR): void {
    for (let y = 0; y < this.h; y++) {
      const from = y + sy;
      const out = y * this.w;
      if (from < 0 || from >= src.h) {
        this.data.fill(empty, out, out + this.w);
        continue;
      }
      const a = Math.max(0, -sx);
      const b = Math.min(this.w, src.w - sx);
      if (a > 0) this.data.fill(empty, out, out + Math.min(a, this.w));
      if (b > a) this.data.set(src.data.subarray(from * src.w + sx + a, from * src.w + sx + b), out + a);
      if (b < this.w) this.data.fill(empty, out + Math.max(0, b), out + this.w);
    }
  }
}

/** Surround every opaque pixel with `c`: gives characters a border that reads on any background. */
export function outlined(src: Surface, c: number, corners = false): Surface {
  const out = new Surface(src.w + 2, src.h + 2);
  for (let y = 0; y < src.h; y++) {
    for (let x = 0; x < src.w; x++) {
      if (src.data[y * src.w + x] === CLEAR) continue;
      const k = (y + 1) * out.w + x + 1;
      out.data[k - 1] = out.data[k + 1] = out.data[k - out.w] = out.data[k + out.w] = c;
      if (corners) {
        out.data[k - out.w - 1] = out.data[k - out.w + 1] = c;
        out.data[k + out.w - 1] = out.data[k + out.w + 1] = c;
      }
    }
  }
  out.blit(src, 1, 1);
  return out;
}
