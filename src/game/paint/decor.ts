import type { Surface } from '../../engine/surface.ts';
import { art, bend, parted, stand } from '../art/art.ts';
import type { SpriteId } from '../art/art.ts';
import { BREEZE } from '../art/layers.ts';
import { SPRITES } from '../art/sprites.ts';
import type { Decor, DecorLayer, Level } from '../level/types.ts';

/** A sprite can be renamed or removed. The game goes on without it; a test points it out. */
const known = (d: Decor): boolean => d.art in SPRITES;

/** Sprites somebody put in one layer of a climb just because they look nice. `at` says where a place in the climb is on `s`. */
export function paintDecor(level: Level, section: number, layer: DecorLayer, s: Surface, at?: (d: Decor) => { x: number; y: number }): void {
  for (const d of level.decor) {
    if (d.section !== section || d.layer !== layer || !known(d)) continue;
    const { x, y } = at ? at(d) : d;
    stand(s, d.art as SpriteId, x, y, { flip: d.flip });
  }
}

/** Those in the foreground, moving a little in the breeze. True if there was anything to draw. `egg` is where to let the player see through. */
export function drawForeground(s: Surface, level: Level, at: (d: Decor) => { x: number; y: number }, t: number, calm: boolean, egg: { x: number; y: number } | null): boolean {
  let any = false;
  for (const d of level.decor) {
    if (d.layer !== 'foreground' || !known(d)) continue;
    const id = d.art as SpriteId;
    const a = art(id);
    const { x, y } = at(d);
    if (y < -4 || y - a.h > s.h + 4 || x + a.w / 2 < -4 || x - a.w / 2 > s.w + 4) continue;
    any = true;
    const swing = calm ? 0 : Math.sin(t * 1.1 + d.y * 0.05) * 1.6 + Math.sin(t * 2.3 + d.x) * 0.5;
    // Boughs are drawn growing from the left.
    const loose = BREEZE[id];
    if (!loose) stand(s, id, x, y, { flip: d.flip });
    else bend(s, id, x, y, (u, v) => (loose === 'tip' ? { x: 0, y: swing * (d.flip ? 1 - u : u) } : { x: swing * (loose === 'top' ? 1 - v : v), y: 0 }), d.flip);
  }
  if (any && egg) parted(s, egg.x, egg.y, 30);
  return any;
}
