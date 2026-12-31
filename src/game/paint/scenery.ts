import { SKY } from '../../engine/palette.ts';
import { CLEAR, Surface } from '../../engine/surface.ts';
import { MARGIN } from '../level/builder.ts';
import type { Level } from '../level/types.ts';
import { FIELD } from '../level/types.ts';
import { paintFarSky, paintThinAir } from './thinair.ts';
import { paintFarTown, paintTown } from './town.ts';
import * as forest from './understory.ts';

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
  const [s1, s2, s3] = level.sections;
  forest.paintFarForest(far, near, row(s1!.top, FAR_RATE) + 100, far.h, row(s1!.top, NEAR_RATE) + 60, near.h);

  paintFarTown(far, near, row(s2!.top, FAR_RATE) + 60, row(s1!.top, FAR_RATE) + 100, row(s2!.top, NEAR_RATE) + 110, row(s1!.top, NEAR_RATE) + 60);
  paintFarSky(far, near, row(s2!.top, FAR_RATE) + 60, row(s2!.top, NEAR_RATE) + 110);

  const of = (i: number, look: string) => level.plats.filter((p) => p.section === i && p.look === look);

  forest.paintForestBackdrop(world, s1!);
  forest.paintForestEdges(world, s1!, MARGIN, FIELD);
  forest.paintCanopy(world, s1!, MARGIN, FIELD);
  forest.paintHollow(world, of(0, 'bark'), of(0, 'shelf').find((p) => p.w > 60)!);
  forest.paintForestFloor(world, front, s1!, MARGIN, FIELD);
  paintTown(world, front, level, s2!, MARGIN, FIELD);
  for (const p of of(0, 'shelf')) forest.paintShelf(world, p);
  for (const p of of(0, 'branch')) forest.paintBranch(world, front, p);
  for (const p of of(0, 'nestbox')) forest.paintNestbox(world, p);
  for (const p of of(0, 'log')) forest.paintLog(world, p);
  for (const p of of(0, 'stump')) forest.paintStump(world, p);

  paintThinAir(world, front, level, s3!, MARGIN, FIELD);

  return { top, world, front, far, near };
}
