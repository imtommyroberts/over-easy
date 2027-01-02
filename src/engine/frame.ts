import { clamp } from './math.ts';
import type { Palette } from './palette.ts';
import type { Surface } from './surface.ts';

/** A surface and where its top-left corner sits on screen, in game pixels. Fractions are welcome. */
export interface Layer {
  s: Surface;
  x: number;
  y: number;
}

/** Decides which palette each part of the screen uses. */
export interface Tint {
  row(y: number): Palette;
  /** Inside this circle a different palette applies: how one section bleeds into the next. */
  ring: { x: number; y: number; r: number; row(y: number): Palette } | null;
}

/** Turn a layer's palette indices into pixels. `out` must hold at least w * h entries. */
export function colourize(l: Layer, tint: Tint, out: Uint32Array): void {
  const { data, w, h } = l.s;
  const { ring } = tint;
  for (let y = 0; y < h; y++) {
    const sy = y + l.y;
    const pal = tint.row(sy);
    const start = y * w;
    const end = start + w;
    let k = start;
    if (ring) {
      const dy = sy - ring.y;
      const d2 = ring.r * ring.r - dy * dy;
      if (d2 > 0) {
        const half = Math.sqrt(d2);
        const a = start + clamp(Math.floor(ring.x - half - l.x), 0, w);
        const b = start + clamp(Math.ceil(ring.x + half - l.x), 0, w);
        for (; k < a; k++) out[k] = pal[data[k]!]!;
        const inside = ring.row(sy);
        for (; k < b; k++) out[k] = inside[data[k]!]!;
      }
    }
    for (; k < end; k++) out[k] = pal[data[k]!]!;
  }
}
