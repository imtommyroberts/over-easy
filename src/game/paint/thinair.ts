import { mod, Rng, smoothstep } from '../../engine/math.ts';
import { CLEAR, Surface } from '../../engine/surface.ts';
import { art, fill, ledge, nearest, stand } from '../art/art.ts';
import type { Level, Plat, Section } from '../level/types.ts';
import { paintStorm } from './hazards.ts';
import { COVER } from './kit.ts';

/** The sun, and a few clouds a long way off. */
export function paintFarSky(far: Surface, near: Surface, n1: number): void {
  const rng = new Rng(90);
  stand(far, 'The sky/Sun/Rising', 408.5, 145);
  for (let y = 40; y < n1 - 20; y += rng.int(90, 140)) stand(near, 'The sky/Distant cloud/Broken line', rng.int(20, near.w - 20), y);
}

/** How far the banks of cloud draw back towards the top: there is only open sky around the nest. */
const OPENS = { below: 170, over: 260, by: 170 };

/** Banks of cloud closing off either side of the open sky. */
export function paintCloudBanks(s: Surface, sec: Section, margin: number, field: number): void {
  const a = art('The sky/Cloud bank/Repeats upwards');
  for (let y = sec.floor - 1; y >= sec.top - 330; y--) {
    const row = mod(y - sec.floor, a.h);
    const back = Math.round(OPENS.by * smoothstep((sec.top + OPENS.below - y) / OPENS.over));
    for (let d = back; d < margin; d++) {
      // Behind the bank, more of whatever is at its far side.
      const c = a.get(Math.min(d - back, a.w - 1), row);
      if (c === CLEAR) continue;
      s.set(field + d, y, c);
      s.set(-1 - d, y, c);
    }
  }
}

/** The top of the weather: floor of the last section, ceiling of the town. */
export function paintCloudDeck(s: Surface, front: Surface, sec: Section, margin: number, field: number): void {
  const y = sec.floor;
  // The tip of the clock tower's weathervane. The rooster on it is real.
  const vx = field / 2;
  stand(s, 'The sky/Weathervane/Under the rooster', vx + 0.5, y + 2);
  const id = 'The sky/Cloud floor/Repeats sideways';
  const a = art(id);
  // Whoever is standing here sinks in up to the waist.
  // The bumps along the top are taller than those on a cloud.
  const top = y - COVER + 47 - a.h;
  const lip = new Surface(a.w, y - top);
  lip.blit(a, 0, 0);
  fill(s, id, -margin, top, field + margin * 2, a.h);
  for (let x = -margin; x < field + margin; x += a.w) front.blit(lip, x, top);
}

/** All of it is in front of the egg, which comes up through it and then stands in it. */
export function paintCloud(front: Surface, p: Plat): void {
  ledge(front, nearest(p.w, ['The sky/Cloud/Tiny', 'The sky/Cloud/Small', 'The sky/Cloud/Medium', 'The sky/Cloud/Large']), p.x, p.y - COVER, p.w);
}

/** A birch that grew until it ran out of weather, right under the nest. It starts just below the lowest bough. */
export function paintLastTree(s: Surface, sec: Section, boughs: readonly Plat[], middle: number): void {
  if (!boughs.length) return;
  const y1 = sec.top + 14;
  const y0 = Math.max(...boughs.map((p) => p.y)) + 20;
  // Thinner towards the top. Any extra height is more of the middle.
  let y = y0;
  const part = (id: 'The sky/Birch/Bottom' | 'The sky/Birch/Middle' | 'The sky/Birch/Top'): void => {
    const a = art(id);
    const tall = Math.min(a.h, y - y1);
    if (tall <= 0) return;
    const piece = new Surface(a.w, tall);
    piece.blit(a, 0, tall - a.h);
    s.blit(piece, middle - a.w / 2, y - tall);
    y -= tall;
  };
  part('The sky/Birch/Bottom');
  while (y - y1 > art('The sky/Birch/Top').h + 8) part('The sky/Birch/Middle');
  part('The sky/Birch/Top');
  part('The sky/Birch/Top');
}

export function paintBough(s: Surface, p: Plat): void {
  ledge(s, nearest(p.w, ['The sky/Branch/Short', 'The sky/Branch/Long']), p.x, p.y, p.w, p.side === 'r');
}

export function paintNest(s: Surface, front: Surface, p: Plat): void {
  const { y } = p;
  const cx = p.x + p.w / 2;
  // Forked branches holding it up.
  stand(s, 'The sky/Nest/Boughs underneath', cx + 0.5, y + 33);
  // Back rim, then the front of the bowl in the front layer: the bird stands inside.
  stand(s, 'The sky/Nest/Back rim', cx, y + 7);
  stand(front, 'The sky/Nest/Home', cx, y + 21);
}

export function paintThinAir(s: Surface, front: Surface, level: Level, sec: Section, margin: number, field: number, backdrop = true): void {
  const all = level.plats.filter((p) => level.sections[p.section] === sec);
  if (backdrop) {
    paintCloudBanks(s, sec, margin, field);
    const nest = all.find((p) => p.look === 'nest');
    if (nest) paintLastTree(s, sec, all.filter((p) => p.look === 'bough'), nest.x + nest.w / 2);
    paintCloudDeck(s, front, sec, margin, field);
  }
  for (const p of all) {
    if (p.look === 'cloud') paintCloud(front, p);
    else if (p.look === 'storm') paintStorm(front, p);
    else if (p.look === 'bough') paintBough(s, p);
    else if (p.look === 'nest') paintNest(s, front, p);
  }
}
