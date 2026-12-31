/**
 * A software framebuffer of palette indices.
 *
 * Nothing in the game draws RGB. Everything draws an index, and the index becomes a colour only
 * when the frame is presented. That is what lets a whole section change colour in an expanding ring.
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

  frame(x: number, y: number, w: number, h: number, c: number): void {
    this.rect(x, y, w, 1, c);
    this.rect(x, y + h - 1, w, 1, c);
    this.rect(x, y, 1, h, c);
    this.rect(x + w - 1, y, 1, h, c);
  }

  /** Rectangle with its corners knocked off: the default friendly shape for signs and bubbles. */
  slab(x: number, y: number, w: number, h: number, c: number, corner = 1): void {
    for (let i = 0; i < corner; i++) {
      const inset = corner - i;
      this.rect(x + inset, y + i, w - inset * 2, 1, c);
      this.rect(x + inset, y + h - 1 - i, w - inset * 2, 1, c);
    }
    this.rect(x, y + corner, w, h - corner * 2, c);
  }

  line(x0: number, y0: number, x1: number, y1: number, c: number, thick = 1): void {
    let x = Math.round(x0);
    let y = Math.round(y0);
    const ex = Math.round(x1);
    const ey = Math.round(y1);
    const dx = Math.abs(ex - x);
    const dy = -Math.abs(ey - y);
    const sx = x < ex ? 1 : -1;
    const sy = y < ey ? 1 : -1;
    let err = dx + dy;
    const half = Math.floor(thick / 2);
    for (;;) {
      if (thick === 1) this.set(x, y, c);
      else this.rect(x - half, y - half, thick, thick, c);
      if (x === ex && y === ey) return;
      const e2 = 2 * err;
      if (e2 >= dy) {
        err += dy;
        x += sx;
      }
      if (e2 <= dx) {
        err += dx;
        y += sy;
      }
    }
  }

  ellipse(cx: number, cy: number, rx: number, ry: number, c: number): void {
    if (rx <= 0 || ry <= 0) return;
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      const k = (y + 0.5 - cy) / ry;
      if (k * k >= 1) continue;
      const half = rx * Math.sqrt(1 - k * k);
      const x0 = Math.round(cx - half);
      const x1 = Math.round(cx + half);
      if (x1 > x0) this.rect(x0, y, x1 - x0, 1, c);
    }
  }

  disc(cx: number, cy: number, r: number, c: number): void {
    this.ellipse(cx, cy, r, r, c);
  }

  /** Filled polygon, even-odd. Points are flat [x0, y0, x1, y1, ...]. */
  poly(pts: readonly number[], c: number): void {
    let lo = Infinity;
    let hi = -Infinity;
    for (let i = 1; i < pts.length; i += 2) {
      lo = Math.min(lo, pts[i]!);
      hi = Math.max(hi, pts[i]!);
    }
    const n = pts.length / 2;
    const xs: number[] = [];
    for (let y = Math.floor(lo); y < Math.ceil(hi); y++) {
      xs.length = 0;
      const sy = y + 0.5;
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        const ax = pts[i * 2]!;
        const ay = pts[i * 2 + 1]!;
        const bx = pts[j * 2]!;
        const by = pts[j * 2 + 1]!;
        if (ay <= sy !== by <= sy) xs.push(ax + ((sy - ay) / (by - ay)) * (bx - ax));
      }
      xs.sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i += 2) {
        const x0 = Math.round(xs[i]!);
        const x1 = Math.round(xs[i + 1]!);
        if (x1 > x0) this.rect(x0, y, x1 - x0, 1, c);
      }
    }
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

/**
 * The house style: a filled shape with a one-pixel line drawn just inside its edge, so the
 * silhouette stays exactly where the collision box says it is.
 */
export function inked(
  dst: Surface,
  x: number,
  y: number,
  w: number,
  h: number,
  shape: (mask: Surface) => void,
  fill: number,
  line: number,
  detail?: (s: Surface) => void,
): void {
  const px = Math.floor(x);
  const py = Math.floor(y);
  const mask = new Surface(w + 2, h + 2).at(-px + 1, -py + 1);
  shape(mask);
  const out = new Surface(mask.w, mask.h).at(mask.ox, mask.oy);
  for (let j = 0; j < mask.h; j++) {
    for (let i = 0; i < mask.w; i++) {
      const k = j * mask.w + i;
      if (mask.data[k] === CLEAR) continue;
      const edge =
        i === 0 || j === 0 || i === mask.w - 1 || j === mask.h - 1 ||
        mask.data[k - 1] === CLEAR || mask.data[k + 1] === CLEAR ||
        mask.data[k - mask.w] === CLEAR || mask.data[k + mask.w] === CLEAR;
      out.data[k] = edge ? line : fill;
    }
  }
  if (detail) {
    // Details may only land on the interior; the ink line always wins.
    const before = out.data.slice();
    detail(out);
    for (let k = 0; k < before.length; k++) if (before[k] !== fill) out.data[k] = before[k]!;
  }
  dst.blit(out, px - 1, py - 1);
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
