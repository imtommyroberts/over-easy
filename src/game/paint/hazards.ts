import { clamp, easeOut, mod, Rng, TAU } from '../../engine/math.ts';
import { CLEAR, Surface } from '../../engine/surface.ts';
import { art, faded, fill, heightened, ledge, LEDGES, lengthened, nearest, row, stand } from '../art/art.ts';
import type { SpriteId } from '../art/art.ts';
import { JAY } from '../art/birds.ts';
import { FIELD } from '../level/types.ts';
import type { Hazard, Plat, Updraft } from '../level/types.ts';
import { beatAt, threat } from '../sim.ts';
import { CUCKOO_WARN } from '../tuning.ts';
import { COVER, looksOf } from './kit.ts';

/** Seconds until a beat next comes on, or 0 while it is on. */
const until = (h: Hazard, t: number): number => {
  const u = beatAt(h.beat!, t);
  return u < h.beat!.on ? 0 : (1 - u) * h.beat!.period;
};

/** `t` must be the simulation's own clock, or what you see is not what hits you. */
export function drawHazard(s: Surface, h: Hazard, t: number): void {
  if (h.look === 'bramble') bramble(s, h);
  else if (h.look === 'acorn') acorn(s, h, t);
  else if (h.look === 'cuckoo') cuckoo(s, h, t);
  else spark(s, h, t);
}

function bramble(s: Surface, h: Hazard): void {
  ledge(s, nearest(h.w, ['The woods/Bramble/Small', 'The woods/Bramble/Large']), h.x, h.y + h.h, h.w, looksOf(h, 77).chance(0.5));
}

function acorn(s: Surface, h: Hazard, t: number): void {
  const cx = h.x + h.w / 2;
  const wait = until(h, t);
  // The jay, on a twig that is not for standing on. It ducks just before letting go.
  const right = cx > FIELD / 2;
  const tip = right ? cx - 7 : cx + 7;
  ledge(s, 'The woods/Jay branch/Not for standing on', right ? tip : 0, h.y - 5, right ? FIELD - tip : tip, right);
  const ducking = wait > 0 && wait < 0.55;
  const jay = ducking && (t * 14) % 2 < 1 ? JAY.drop : JAY.watch;
  s.blit(jay, cx - jay.w / 2 + (right ? 5 : -5), h.y - 5 - jay.h + 1, { flip: right });
  // Old shells, so it is clear where not to stand before the first one lands.
  stand(s, 'The woods/Acorn/Where they land', cx + 0.5, h.y + h.drop + 8);
  if (ducking) return nut(s, cx, h.y - 3);
  const fallen = threat(h, t);
  if (fallen >= 0) return nut(s, cx, h.y + fallen + 4);
  // Bits, for a moment, where it landed.
  const since = beatAt(h.beat!, t) * h.beat!.period - h.beat!.on * h.beat!.period;
  if (since < 0.22) for (const d of [-1, 1]) stand(s, 'The woods/Acorn/Crumb', cx + 1 + d * (3 + since * 40), h.y + h.drop + 8 - since * 30 + since * since * 130);
}

function nut(s: Surface, cx: number, cy: number): void {
  stand(s, 'The woods/Acorn/Falling', cx + 0.5, cy + 5);
}

function cuckoo(s: Surface, h: Hazard, t: number): void {
  const wall = h.dir > 0 ? h.x : h.x + h.w;
  const d = h.dir;
  const wait = until(h, t);
  const warned = CUCKOO_WARN - wait;
  // The door is part of the wall behind, so it always shows where to be careful. The whole house shakes before anybody comes out.
  const shaking = wait > 0 && warned > 0 ? Math.round(Math.sin(t * 55)) : 0;
  stand(s, warned > 0 ? 'The town/Cuckoo door/Open' : 'The town/Cuckoo door/Shut', wall - d * 5.5, h.y + 12 + shaking, { flip: d < 0 });
  if (warned <= 0) return;
  if (wait > 0) {
    // Head out of the door, looking, a little further each moment, and a box round everything within reach.
    stand(s, 'The town/Cuckoo/Peeping', wall + d * Math.round(-4 + 3 * clamp(warned / 0.5, 0, 1)), h.y + 9 + shaking, { flip: d < 0 });
    if (wait < 0.45 || (t * 7) % 1 < 0.6) stand(s, 'The town/Cuckoo/How far it will come', wall + (d * h.w) / 2, h.y + h.h, { flip: d < 0 });
    return;
  }
  const u = beatAt(h.beat!, t) / h.beat!.on;
  const out = Math.round((h.w - 6) * (u < 0.75 ? easeOut(clamp(u * 7, 0, 1)) : 1 - (u - 0.75) * 4));
  const long = out + 4;
  if (long > 0) row(s, 'The town/Cuckoo/Spring', d > 0 ? wall - 6 : wall + 6 - long, d > 0 ? wall - 6 + long : wall + 6, h.y + 9);
  const cy = h.y + 5;
  const cx = wall + d * (out - 2);
  stand(s, 'Birds/Cuckoo/Out of its door', cx + d * 1.5, cy + 6, { flip: d < 0 });
}

const STRIKES: readonly SpriteId[] = ['The sky/Lightning/Striking 1', 'The sky/Lightning/Striking 2', 'The sky/Lightning/Striking 3', 'The sky/Lightning/Striking 4'];
const CRACKLES: readonly SpriteId[] = ['The sky/Lightning/Crackling 1', 'The sky/Lightning/Crackling 2', 'The sky/Lightning/Crackling 3'];

function spark(s: Surface, h: Hazard, t: number): void {
  const base = h.y + h.h - COVER;
  const wait = until(h, t);
  if (wait > 0.9) return;
  const live = wait === 0;
  const rng = new Rng(h.id * 31 + Math.floor(t * (live ? 30 : 16)));
  for (let k = 0; k < (live ? 6 : 2); k++) {
    const id = rng.pick(live ? STRIKES : CRACKLES);
    const half = art(id).w / 2;
    stand(s, id, clamp(h.x + rng.range(2, h.w - 3), h.x + half, h.x + h.w - half), base, { flip: rng.chance(0.5) });
  }
  // Its eyes light up as well.
  stand(s, 'The sky/Storm cloud/Eyes lit up', h.x + h.w / 2 + 0.5, base + 7);
}

/** A cloud in a mood. Dark right through, so it is never mistaken for the other kind. */
export function paintStorm(s: Surface, p: Plat): void {
  ledge(s, nearest(p.w, ['The sky/Storm cloud/Small', 'The sky/Storm cloud/Large']), p.x, p.y - COVER, p.w);
}

/** Warm air: wavering strokes going up, thinning out at the top. */
export function drawUpdraft(s: Surface, u: Updraft, t: number): void {
  const tall = u.y1 - u.y0;
  const wide = u.x1 - u.x0;
  // A paler shaft, drifting up in dots and fading towards the top.
  const shaft = new Surface(wide, tall);
  fill(shaft, 'The sky/Warm air/Shimmer', 0, 0, wide, tall, 0, Math.floor(t * 40));
  faded(s, shaft, u.x0, u.y0, (y) => Math.min(1, (y + 14) / 60));
  const stroke = art('The sky/Warm air/Rising streak');
  for (let i = 0; i < tall / 14; i++) {
    const up = mod(t * (62 + (i % 3) * 14) + i * tall * 0.618, tall);
    const x = u.x0 + 4 + mod(i * 0.7549, 1) * (wide - 6) - stroke.w / 2;
    const len = Math.min(stroke.h, Math.ceil(tall - up));
    for (let j = 0; j < len; j++) {
      const y = u.y1 - up + j;
      if (y >= u.y1) break;
      const sway = Math.round(x + Math.sin(y * 0.16 + t * 2) * 2);
      for (let k = 0; k < stroke.w; k++) {
        const c = stroke.data[j * stroke.w + k]!;
        if (c !== CLEAR) s.set(sway + k, y, c);
      }
    }
  }
  // Loose dots down either side mark where it stops.
  for (const x of [u.x0, u.x1 - 1]) fill(s, 'The sky/Warm air/Edge', x, u.y0, 1, tall, 0, t * 40);
}

/** A young branch. `at` gives the height of its top under each x. */
export function drawSapling(s: Surface, p: Plat, at: (x: number) => number): void {
  const { x, w } = p;
  const [base, below] = LEDGES['The woods/Young branch/Bending'];
  const a = lengthened(art('The woods/Young branch/Bending'), w - base);
  const left = Math.round(x + w / 2 - a.w / 2);
  // Each column drops as far as the branch has bent under it.
  for (let i = 0; i < a.w; i++) {
    const top = Math.round(at(clamp(left + i, x, x + w - 1) + 0.5)) + below - a.h;
    const from = p.side === 'r' ? a.w - 1 - i : i;
    for (let j = 0; j < a.h; j++) {
      const c = a.data[j * a.w + from]!;
      if (c !== CLEAR) s.set(left + i, top + j, c);
    }
  }
}

/** A shutter hinged at the wall: flat out while you can stand on it, folded up when you cannot. */
export function drawShutter(s: Surface, p: Plat, t: number): void {
  const { x, y, w } = p;
  const u = beatAt(p.beat!, t);
  const right = p.side === 'r';
  const open = u < p.beat!.on;
  const wait = (open ? p.beat!.on - u : 1 - u) * p.beat!.period;
  const rattle = wait < 0.5 ? Math.round(Math.sin(t * 60)) : 0;
  // A warning light on the end, so the colour says it before the rattle does.
  if (open) return ledge(s, wait < 0.5 ? 'The town/Shutter/About to shut' : 'The town/Shutter/Open', x, y + rattle, w, right);
  const shut = heightened(art('The town/Shutter/Shut'), w - 26);
  s.blit(shut, (right ? x + w - shut.w : x) + rattle, y + 4 - shut.h, { flip: right });
  ledge(s, 'The town/Shutter/Where it will be', x, y, w, right);
}

export function drawFeather(s: Surface, p: Plat, x: number, y: number, t: number): void {
  const feather = art('The sky/Feather/Falling');
  const path = p.path;
  if (path?.kind !== 'fall') return;
  const u = mod(t / path.period + path.phase, 1);
  const present = clamp(Math.min(u, 1 - u) / 0.07, 0, 1);
  const flip = Math.cos(TAU * u * 2) < 0;
  faded(s, feather, Math.round(x + p.w / 2 - feather.w / 2), y + 8 - feather.h, present, flip);
}
