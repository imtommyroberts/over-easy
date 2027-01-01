import { mod, Rng, smoothstep } from '../../engine/math.ts';
import { CLEAR, Surface } from '../../engine/surface.ts';
import { art, fill, ledge, nearest, stand } from '../art/art.ts';
import type { Level, Plat, Section } from '../level/types.ts';
import { paintStorm } from './hazards.ts';
import { COVER } from './kit.ts';
import { paintTreePieces, paintTrunk } from './tree.ts';

/** Sun, streaks and soft clouds, for the slow layers. */
export function paintFarSky(far: Surface, near: Surface, f1: number, n1: number, spare: number): void {
  const rng = new Rng(90);
  // Only tall screens see this far up.
  const above = new Rng(91);
  for (let y = spare; y < 0; y += above.int(16, 34)) ledge(far, 'The sky/High cloud/Short', above.int(-40, far.w - 60), y, above.int(60, 120));
  stand(far, 'The sky/Sun/Rising', 408.5, 145);
  for (let y = 24; y < f1 - 20; y += rng.int(16, 34)) {
    const x = rng.int(-40, far.w - 60);
    const w = rng.int(60, 190);
    ledge(far, nearest(w, ['The sky/High cloud/Short', 'The sky/High cloud/Long']), x, y, w, rng.chance(0.5));
  }
  // The town's night sky meets the morning among the clouds.
  for (let y = 40; y < n1 - 20; y += rng.int(44, 78)) {
    const x = rng.int(-50, near.w - 30);
    const w = rng.int(70, 150);
    const h = rng.int(18, 34);
    stand(near, w < 90 ? 'The sky/Distant cloud/Small' : w < 125 ? 'The sky/Distant cloud/Medium' : 'The sky/Distant cloud/Large', x + w / 2, y + h * 0.8);
  }
  // Someone else's commute.
  for (let i = 0; i < 9; i++) {
    const bx = rng.int(40, near.w - 60);
    const by = rng.int(60, n1 - 60);
    const n = rng.int(3, 6);
    for (let k = 0; k < n; k++) stand(near, 'The sky/Distant bird/Gliding', bx + k * 9 + 0.5, by + Math.abs(k - 2) * 5 + 1);
  }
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
  // The rooster found somewhere to stand. Whoever snapped it off is not known.
  stand(s, 'The tree/Stub/Under the rooster', field / 2, y + 2);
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

export function paintNest(s: Surface, front: Surface, p: Plat): void {
  const { y } = p;
  const cx = p.x + p.w / 2;
  // Forked branches holding it up.
  stand(s, 'The sky/Nest/Boughs underneath', cx + 0.5, y + 28);
  // Back rim, then the front of the bowl in the front layer: the egg sits inside.
  stand(s, 'The sky/Nest/Back rim', cx, y + 2);
  stand(front, 'The sky/Nest/Home', cx, y + 16);
}

export function paintThinAir(s: Surface, front: Surface, level: Level, sec: Section, margin: number, field: number, backdrop = true): void {
  const all = level.plats.filter((p) => level.sections[p.section] === sec);
  if (backdrop) {
    paintCloudBanks(s, sec, margin, field);
    paintTrunk(s, level, sec);
    paintCloudDeck(s, front, sec, margin, field);
  }
  paintTreePieces(s, front, level, all);
  for (const p of all) {
    if (p.look === 'cloud') paintCloud(front, p);
    else if (p.look === 'storm') paintStorm(front, p);
    else if (p.look === 'nest') paintNest(s, front, p);
  }
}
