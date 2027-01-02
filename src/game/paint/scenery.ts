import { SKY } from '../../engine/palette.ts';
import { CLEAR, Surface } from '../../engine/surface.ts';
import { MARGIN } from '../level/builder.ts';
import type { Level } from '../level/types.ts';
import { FIELD } from '../level/types.ts';
import { RATES } from '../art/layers.ts';
import { style } from '../art/style.ts';
import { INDOORS, paintClearing, paintForestBehind, paintMoon } from './clearing.ts';
import { paintDecor } from './decor.ts';
import { paintFarSky, paintSkyBehind, paintThinAir } from './thinair.ts';
import { OVER_THE_ROAD, paintFarTown, paintTown, paintTownBehind } from './town.ts';
import { paintTreePieces, paintTrunk, trunkAt } from './tree.ts';
import { paintFarForest, paintForestEdges, paintForestFloor, paintForestPieces } from './understory.ts';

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
  /** The slow layers, placed so that `inSlow` says where a height in the world is on them. */
  backdrop: Surface;
  midground: Surface;
}

/** Half the height of an ordinary screen: how far the top of a slow layer is above the middle of the view. */
const HALF = 120;
/** Spare rows at the top of the slow layers, for tall screens. */
const SPARE = 160;

/** The row of a slow layer that is level with world height `y` when `y` is in the middle of the screen. */
export const inSlow = (y: number, top: number, rate: number): number => (y - top) * rate + HALF * (1 - rate);

export function paintScenery(level: Level): Scenery {
  const last = level.sections[level.sections.length - 1]!;
  const top = last.top - HEADROOM;
  const height = CELLAR - top;
  const width = FIELD + MARGIN * 2;
  const world = new Surface(width, height).at(MARGIN, -top);
  const front = new Surface(width, height).at(MARGIN, -top);
  const deep = { far: Math.ceil(height * RATES.backdrop + 420), near: Math.ceil(height * RATES.midground + 420) };
  const far = new Surface(width, deep.far + SPARE, SKY).at(0, SPARE);
  const near = new Surface(width, deep.near + SPARE, CLEAR).at(0, SPARE);

  const row = (y: number, rate: number): number => Math.round((y - top) * rate);
  const [s1, s2] = level.sections;
  if (!style.planes) {
    // What is far away is on the same layer as the climb, as the oldest machines had it.
    if (style.short && style.bits !== 8) paintMoon(world, FIELD - 62, s1!.top - 62);
    paintForestBehind(world, s1!.top + (style.short ? 20 : -INDOORS), s1!.floor, s1!.floor - 40, null, trunkAt(level, s1!.floor - 400), style.short ? [] : OVER_THE_ROAD.map(([x]) => x));
    if (!style.short) {
      paintTownBehind(world, s2!);
      paintSkyBehind(world, last);
    }
    level.sections.forEach((_sec, i) => {
      if (style.short && i > 0) return;
      for (const layer of ['backdrop', 'midground'] as const) paintDecor(level, i, layer, world);
      paintSection(level, i, world, front);
    });
    if (style.short) paintClearing(world, level, MARGIN, FIELD);
    return { top, world, front, backdrop: far, midground: near };
  }
  if (style.short) {
    const ground = (y: number): number => Math.round(inSlow(y, top, RATES.midground));
    paintForestBehind(near, ground(s1!.top + 40), deep.near, ground(s1!.floor), ground(s1!.top - 60));
    paintSection(level, 0, world, front);
    paintClearing(world, level, MARGIN, FIELD);
    return { top, world, front, backdrop: far, midground: near };
  }
  paintFarForest(far, near, row(s1!.top, RATES.backdrop) + 100, deep.far, row(s1!.top, RATES.midground) + 60, deep.near, Math.round(inSlow(s1!.floor, top, RATES.midground)));
  paintFarTown(far, near, row(s2!.top, RATES.backdrop) + 60, row(s1!.top, RATES.backdrop) + 100, row(s2!.top, RATES.midground) + 110, row(s1!.top, RATES.midground) + 60);
  paintFarSky(far, near, row(s2!.top, RATES.backdrop) + 60, row(s2!.top, RATES.midground) + 110, -SPARE);
  level.sections.forEach((_sec, i) => {
    for (const [s, layer] of [[far, 'backdrop'], [near, 'midground']] as const) paintDecor(level, i, layer, s, (d) => ({ x: d.x + MARGIN, y: inSlow(d.y, top, RATES[layer]) }));
  });
  level.sections.forEach((_sec, i) => paintSection(level, i, world, front));

  return { top, world, front, backdrop: far, midground: near };
}

/**
 * One section of the world, on surfaces that have been placed with `at` in world coordinates. Without the
 * backdrop it is only the pieces the level lists, and none of the walls, trunks or ground around them.
 */
export function paintSection(level: Level, index: number, world: Surface, front: Surface, backdrop = true): void {
  const sec = level.sections[index]!;
  if (index === 0) {
    if (backdrop) {
      paintTrunk(world, level, sec);
      paintForestEdges(world, sec, MARGIN, FIELD);
      paintForestFloor(world, front, sec, MARGIN, FIELD);
    }
    paintTreePieces(world, front, level, level.plats.filter((p) => p.section === index));
    paintForestPieces(world, level.plats.filter((p) => p.section === index));
  } else if (index === 1) paintTown(world, front, level, sec, MARGIN, FIELD, backdrop);
  else paintThinAir(world, front, level, sec, MARGIN, FIELD, backdrop);
  paintDecor(level, index, 'back', world);
  paintDecor(level, index, 'front', front);
}
