import { mod, Rng, smoothstep } from '../../engine/math.ts';
import { CLEAR, Surface } from '../../engine/surface.ts';
import { art, ledge, stand } from '../art/art.ts';
import type { Level, Plat, Section } from '../level/types.ts';
import { paintStorm } from './hazards.ts';
import { COVER, looksOf } from './kit.ts';
import { paintDeck, paintTreePieces, paintTrunk } from './tree.ts';

/** Sun, streaks and soft clouds, for the slow layers. */
export function paintFarSky(far: Surface, near: Surface, f1: number, n1: number, spare: number): void {
  const rng = new Rng(90);
  // Only tall screens see this far up.
  const above = new Rng(91);
  for (let y = spare; y < 0; y += above.int(16, 34)) ledge(far, 'The sky/High cloud/Streak', above.int(-40, far.w - 60), y, above.int(60, 120));
  stand(far, 'The sky/Sun/Rising', 408.5, 145);
  for (let y = 24; y < f1 - 20; y += rng.int(16, 34)) {
    const x = rng.int(-40, far.w - 60);
    const w = rng.int(60, 190);
    ledge(far, 'The sky/High cloud/Streak', x, y, w, rng.chance(0.5));
  }
  // The town's night sky meets the morning among the clouds.
  for (let y = 40; y < n1 - 20; y += rng.int(44, 78)) {
    const x = rng.int(-50, near.w - 30);
    stand(near, 'The sky/Distant cloud/Drifting', x + 50, y + 24, { flip: rng.chance(0.5) });
  }
}

/** Where the nearest of the other nests are, and how far up. */
const FAR_NESTS = [[226, 300], [30, 480], [92, 850], [290, 1130], [286, 1620]] as const;

/** The same on the climb's own layer, and fewer of them, so that there is never any doubt about which clouds to stand on. */
export function paintSkyBehind(s: Surface, sec: Section): void {
  const rng = new Rng(90);
  // Other people's nests, a long way off.
  for (const [x, up] of FAR_NESTS) stand(s, 'The sky/Far nest/Lit', x, sec.floor - up);
  let left = true;
  for (let y = sec.floor - 130; y > sec.top - 260; y -= rng.int(88, 120)) {
    const x = left ? rng.int(40, 84) : rng.int(236, 280);
    if (Math.abs(y - sec.top + 30) > 80) stand(s, 'The sky/Distant cloud/Drifting', x, y, { flip: !left });
    ledge(s, 'The sky/High cloud/Streak', left ? rng.int(190, 230) : rng.int(0, 40), y + rng.int(20, 50), 96, left);
    left = !left;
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

/** Where the town stops and the sky starts: the last of its boards, and the chimney with the weathercock on it. */
export function paintLookout(s: Surface, level: Level, sec: Section, field: number): void {
  // Only as much of it as there is above the boards.
  const a = art('The town/Chimney/Tallest');
  const tall = a.h - 15;
  const chimney = new Surface(a.w, tall);
  chimney.blit(a, 0, 0);
  s.blit(chimney, Math.round(field / 2 - a.w / 2), sec.floor - tall);
  paintDeck(s, level, sec);
}

/** All of it is in front of the egg, which comes up through it and then stands in it. */
export function paintCloud(front: Surface, p: Plat): void {
  ledge(front, 'The sky/Cloud/For standing on', p.x, p.y - COVER, p.w, looksOf(p, 17).chance(0.5));
}

export function paintNest(s: Surface, front: Surface, p: Plat): void {
  const cx = p.x + p.w / 2;
  // Whoever is home sits between the two.
  stand(s, 'The sky/Nest/Back', cx, p.y + 34);
  stand(front, 'The sky/Nest/Front', cx, p.y + 23);
}

export function paintThinAir(s: Surface, front: Surface, level: Level, sec: Section, margin: number, field: number, backdrop = true): void {
  const all = level.plats.filter((p) => level.sections[p.section] === sec);
  if (backdrop) {
    paintCloudBanks(s, sec, margin, field);
    paintTrunk(s, level, sec);
    paintLookout(s, level, sec, field);
  }
  paintTreePieces(s, front, level, all);
  for (const p of all) {
    if (p.look === 'cloud') paintCloud(front, p);
    else if (p.look === 'storm') paintStorm(front, p);
    else if (p.look === 'nest') paintNest(s, front, p);
  }
}
