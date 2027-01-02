import { Rng } from '../../engine/math.ts';
import type { Surface } from '../../engine/surface.ts';
import { art, column, row, stand, taper } from '../art/art.ts';
import { style } from '../art/style.ts';
import type { Level } from '../level/types.ts';
import { paintDeck, trunkAt } from './tree.ts';
import { paintForestEdges } from './understory.ts';

/** How much there is to see above the canopy. */
const OVER = 420;

/** When the first climb is the only one: the edge of the town, where the mayor is waiting, and nothing beyond it. */
export function paintClearing(s: Surface, level: Level, margin: number, field: number): void {
  const [sec, next] = level.sections;
  const y = sec!.top;
  const edge = { ...next!, floor: y, top: y - OVER };
  taper(s, 'The tree/Trunk/Bark', edge.top, y, (at) => trunkAt(level, at));
  paintForestEdges(s, edge, margin, field);
  paintDeck(s, level, next!);
}

/** A moon, and a few stars around it. */
export function paintMoon(s: Surface, x: number, y: number): void {
  const rng = new Rng(5);
  for (let i = 0; i < 46; i++) {
    const at = { x: x + rng.int(-250, 250), y: y + rng.int(-130, 70) };
    if (Math.hypot(at.x - x, at.y - y + 18) > 34) stand(s, 'The town/Star/Twinkling', at.x, at.y);
  }
  stand(s, 'The town/Moon/Full', x, y);
}

/** Each kind of tree, how far apart they are at the least and the most, and half the width of a trunk. */
const FAR = ['The woods/Distant tree/Far', 30, 52, 5] as const;
const NEAR = ['The woods/Distant tree/Near', 84, 120, 11] as const;
/** How much further up the trees go that have no house on them. Houses in front hide where they end. */
export const INDOORS = 60;
type Span = readonly [left: number, right: number];
/** Whether the leaves between `a` and `b` run across a trunk. Being wholly behind it, or mostly beside the great one, is fine. */
const across = ([a, b]: Span, [l, r]: Span, great: boolean): boolean => {
  const out = Math.max(0, Math.min(b, l) - a) + Math.max(0, b - Math.max(a, r));
  return out < b - a && (great ? out > 0 && out < 13 : true);
};

/**
 * Every tree in the distance on one layer, the further ones first. `moon` is how high the moon is, if it is on this
 * layer. `homes` is where houses stand on top of the nearer trees, which hides the ends of them.
 */
export function paintForestBehind(s: Surface, y0: number, y1: number, ground: number, moon: number | null, trunk: { x: number; w: number } | null = null, homes: readonly number[] = []): void {
  const rng = new Rng(trunk ? 21 : 3);
  if (moon !== null) paintMoon(s, s.w / 2 + 92, moon);
  const left = -s.ox;
  // On the same layer as the great tree, nothing else separates the trees, so they have to stand apart.
  const great: Span | null = trunk && [trunk.x - trunk.w / 2, trunk.x + trunk.w / 2];
  const trunks: Span[] = [];
  const crowded = (x: number, half: number, leafy: boolean): boolean => {
    // With its trunk out of sight, its twigs would seem to grow on the great tree.
    if (x - half >= great![0] && x + half <= great![1]) return true;
    if (trunks.some(([l, r]) => x - half < r + 4 && x + half > l - 4)) return true;
    return leafy && ([[x - 31, x - 11], [x + 11, x + 31]] as const).some((c) => across(c, great!, true) || trunks.some((o) => across(c, o, false)));
  };
  for (const [id, least, most, half] of [FAR, NEAR]) {
    for (let x = left + rng.int(0, 20); x < left + s.w; x += rng.int(least, most)) {
      let home: number | undefined;
      // The furthest are so pale that it does no harm if something nearer is in front of them.
      if (great && half > 5) {
        for (let n = 0; n < 60 && crowded(x, half, half > 5); n++) x++;
        if (crowded(x, half, half > 5)) continue;
        home = homes.find((h) => Math.abs(h - x) < 31);
        x = home ?? x;
        trunks.push([x - half, x + half]);
        if (half > 5) trunks.push([x - 31, x - 11], [x + 11, x + 31]);
      }
      const tall = art(id).h;
      let down = rng.int(0, tall - 1);
      // The canopy must not cut through a clump of leaves. They start 20 and 70 down the picture, and are 11 deep.
      const cut = (at: number): boolean => half > 5 && [20, 70].some((c) => (y1 + at + c + 11 - y0) % tall < 57);
      while (great && cut(down)) down++;
      // The wind is always from the left, and so are the limbs.
      column(s, id, x, home === undefined ? y0 : y0 + INDOORS, y1 + down, rng.chance(0.5) && style.bits !== 8);
    }
  }
  const bushes = 'The woods/Bushes/Repeats sideways';
  // By itself, the layer needs leaves of its own for the trees to end in.
  if (!trunk) row(s, bushes, left, left + s.w, y0 + 60);
  // Tall screens see further down the layer, so the undergrowth goes on to the bottom of it.
  for (let y = ground; y < y1; y += 56) row(s, bushes, left, left + s.w, y + art(bushes).h);
}
