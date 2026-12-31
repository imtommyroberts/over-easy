import type { Surface } from '../../engine/surface.ts';
import { stand } from '../art/art.ts';
import type { SpriteId } from '../art/art.ts';
import { SPRITES } from '../art/sprites.ts';
import type { Level } from '../level/types.ts';

/** Sprites somebody put in the level just because they look nice. */
export function paintDecor(level: Level, section: number, world: Surface, front: Surface): void {
  for (const d of level.decor) {
    // A sprite can be renamed or removed. The game goes on without it; a test points it out.
    if (d.section === section && d.art in SPRITES) stand(d.front ? front : world, d.art as SpriteId, d.x, d.y, { flip: d.flip });
  }
}
