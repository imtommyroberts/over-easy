import { SKY } from '../../engine/palette.ts';
import { CLEAR, Surface } from '../../engine/surface.ts';
import { MARGIN } from '../level/builder.ts';
import type { Level } from '../level/types.ts';
import { FIELD } from '../level/types.ts';
import { paintDecor } from './decor.ts';
import { paintFarSky, paintThinAir } from './thinair.ts';
import { paintFarTown, paintTown } from './town.ts';
import { paintCanopy, paintFarForest, paintForestBackdrop, paintForestEdges, paintForestFloor, paintForestPieces } from './understory.ts';

/** How fast each backdrop scrolls compared with the world. */
export const FAR_RATE = 0.22;
export const NEAR_RATE = 0.5;

/** Room above the summit and below the forest floor. */
export const HEADROOM = 320;
export const CELLAR = 120;

/**
 * All the scenery that never changes, painted once at load. Drawing a frame is then mostly copying
 * a window out of these, which is why the game can afford as much detail as it likes.
 */
export interface Scenery {
  /** World y of row zero in `world` and `front`. */
  top: number;
  world: Surface;
  front: Surface;
  far: Surface;
  near: Surface;
}

export function paintScenery(level: Level): Scenery {
  const last = level.sections[level.sections.length - 1]!;
  const top = last.top - HEADROOM;
  const height = CELLAR - top;
  const width = FIELD + MARGIN * 2;
  const world = new Surface(width, height).at(MARGIN, -top);
  const front = new Surface(width, height).at(MARGIN, -top);
  const far = new Surface(width, height * FAR_RATE + 420, SKY);
  const near = new Surface(width, height * NEAR_RATE + 420, CLEAR);

  const row = (y: number, rate: number): number => Math.round((y - top) * rate);
  const [s1, s2] = level.sections;
  paintFarForest(far, near, row(s1!.top, FAR_RATE) + 100, far.h, row(s1!.top, NEAR_RATE) + 60, near.h);
  paintFarTown(far, near, row(s2!.top, FAR_RATE) + 60, row(s1!.top, FAR_RATE) + 100, row(s2!.top, NEAR_RATE) + 110, row(s1!.top, NEAR_RATE) + 60);
  paintFarSky(far, near, row(s2!.top, FAR_RATE) + 60, row(s2!.top, NEAR_RATE) + 110);
  level.sections.forEach((_sec, i) => paintSection(level, i, world, front));

  return { top, world, front, far, near };
}

/**
 * One section of the world, on surfaces that have been placed with `at` in world coordinates. Without the
 * backdrop it is only the pieces the level lists, and none of the walls, trunks or ground around them.
 */
export function paintSection(level: Level, index: number, world: Surface, front: Surface, backdrop = true): void {
  const sec = level.sections[index]!;
  if (index === 0) {
    if (backdrop) {
      paintForestBackdrop(world, sec);
      paintForestEdges(world, sec, MARGIN, FIELD);
      paintCanopy(world, sec, MARGIN, FIELD);
      paintForestFloor(world, front, sec, MARGIN, FIELD);
    }
    paintForestPieces(world, front, level.plats.filter((p) => p.section === index));
  } else if (index === 1) paintTown(world, front, level, sec, MARGIN, FIELD, backdrop);
  else paintThinAir(world, front, level, sec, MARGIN, FIELD, backdrop);
  paintDecor(level, index, world, front);
}
