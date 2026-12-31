import { sprite } from '../../engine/sprite.ts';
import type { BlitOptions, Surface } from '../../engine/surface.ts';
import { CLEAR } from '../../engine/surface.ts';
import { SPRITES } from './sprites.ts';

export type SpriteId = keyof typeof SPRITES;

const made = new Map<SpriteId, Surface>();

/** A sprite from the list. Shared, so copy it before drawing on it. */
export function art(id: SpriteId): Surface {
  let s = made.get(id);
  if (!s) made.set(id, (s = sprite(SPRITES[id])));
  return s;
}

/** Swap a sprite for another picture until the page closes. The editor previews with this. */
export function repaint(id: SpriteId, s: Surface): void {
  made.set(id, s);
}

/** Draw a sprite with the middle of its bottom edge at (x, y). */
export function stand(s: Surface, id: SpriteId, x: number, y: number, opt?: BlitOptions): void {
  const a = art(id);
  s.blit(a, x - a.w / 2, y - a.h, opt);
}

/** The same, with `wider` and `taller` pixels added to its size: for things that squash. */
export function stretch(s: Surface, id: SpriteId, x: number, y: number, wider: number, taller: number): void {
  const a = art(id);
  const w = Math.max(1, Math.round(a.w + wider));
  const h = Math.max(1, Math.round(a.h + taller));
  const left = Math.round(x - w / 2);
  const top = Math.round(y - h);
  for (let j = 0; j < h; j++) {
    const row = Math.floor(((j + 0.5) / h) * a.h) * a.w;
    for (let i = 0; i < w; i++) {
      const c = a.data[row + Math.floor(((i + 0.5) / w) * a.w)]!;
      if (c !== CLEAR) s.set(left + i, top + j, c);
    }
  }
}

/** The same, with each row or column nudged: for things that sway or sag. */
export function bend(s: Surface, id: SpriteId, x: number, y: number, shift: (u: number, v: number) => { x: number; y: number }): void {
  const a = art(id);
  const left = Math.round(x - a.w / 2);
  const top = Math.round(y - a.h);
  for (let j = 0; j < a.h; j++) for (let i = 0; i < a.w; i++) {
    const c = a.data[j * a.w + i]!;
    if (c === CLEAR) continue;
    const by = shift((i + 0.5) / a.w, (j + 0.5) / a.h);
    s.set(left + i + Math.round(by.x), top + j + Math.round(by.y), c);
  }
}
