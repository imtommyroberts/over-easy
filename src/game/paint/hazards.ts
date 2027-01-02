import { clamp, easeOut, mod, Rng, TAU } from '../../engine/math.ts';
import { CLEAR, Surface } from '../../engine/surface.ts';
import { ALARM, art, emerge, faded, heightened, ledge, LEDGES, lengthened, outline, row, stand } from '../art/art.ts';
import type { LedgeId } from '../art/art.ts';
import { idle } from '../art/motion.ts';
import { style } from '../art/style.ts';
import type { Hazard, Level, Plat, Updraft } from '../level/types.ts';
import { beatAt, threat } from '../sim.ts';
import { CUCKOO_WARN } from '../tuning.ts';
import { COVER } from './kit.ts';
import { wallBy } from './tree.ts';

/** Seconds until a beat next comes on, or 0 while it is on. */
const until = (h: Hazard, t: number): number => {
  const u = beatAt(h.beat!, t);
  return u < h.beat!.on ? 0 : (1 - u) * h.beat!.period;
};

/** How much there is of something that is not there yet: some of its dots, or all of it every other moment. */
const ghostly = (dots: number, t: number): number => (style.dots ? dots : mod(t * 12, 2) < 1 ? 1 : 0);

/** `t` must be the simulation's own clock, or what you see is not what hits you. */
export function drawHazard(s: Surface, level: Level, h: Hazard, t: number): void {
  if (h.look === 'bramble') bramble(s, level, h);
  else if (h.look === 'acorn') acorn(s, level, h, t);
  else if (h.look === 'cuckoo') cuckoo(s, h, t);
  else spark(s, h, t);
}

function bramble(s: Surface, level: Level, h: Hazard): void {
  // Each shares an outline with the next, and none hangs over the end of the ledge.
  const n = Math.max(2, Math.floor((h.w - 1) / 4));
  const half = (n * 4 + 1) / 2;
  const on = level.plats.find((p) => Math.abs(p.y - h.y - h.h) < 3 && h.x + h.w > p.x && h.x < p.x + p.w);
  // The ends of a branch are rounded.
  const cx = on ? clamp(h.x + h.w / 2, on.x + half + 2, on.x + on.w - half - 2) : h.x + h.w / 2;
  for (let i = 0; i < n; i++) stand(s, 'The tree/Bramble/Thorn', cx + (i - (n - 1) / 2) * 4, h.y + h.h);
}

function acorn(s: Surface, level: Level, h: Hazard, t: number): void {
  const cx = h.x + h.w / 2;
  const wait = until(h, t);
  // The jay, on a twig that is not for standing on. It ducks just before letting go.
  const wall = wallBy(level, cx, h.y);
  const right = wall > cx;
  const tip = right ? cx - 9 : cx + 9;
  // In front of the trunk it only needs a stub, and it needs nothing where there is already a ledge or a floor under it.
  const root = wall === cx ? cx - 9 : wall;
  const held = level.plats.some((p) => Math.abs(p.y - h.y) < 14 && cx > p.x - 8 && cx < p.x + p.w + 8);
  if (!held) ledge(s, 'The tree/Jay branch/Not for standing on', Math.min(root, tip), h.y - 5, Math.abs(tip - root), right);
  const ducking = wait > 0 && wait < 0.55;
  stand(s, `Birds/Jay/${ducking ? 'Letting go' : idle(t)}`, cx + (right ? 5 : -5), h.y - 5, { flip: right });
  // Old shells, so it is clear where not to stand before the first one lands.
  stand(s, 'The woods/Acorn/Where they land', cx, h.y + h.drop + 8);
  // It drops through the floor of the next climb, if that is where the jay is.
  const under = held && level.sections.some((sec) => Math.abs(sec.top - h.y) < 12) ? art('The town/Boardwalk/Repeats sideways').h : 0;
  if (ducking) return under ? undefined : nut(s, cx, h.y - 3);
  const fallen = threat(h, t);
  if (fallen >= 0) return fallen < under ? undefined : nut(s, cx, h.y + fallen + 4);
  // Bits, for a moment, where it landed.
  const since = beatAt(h.beat!, t) * h.beat!.period - h.beat!.on * h.beat!.period;
  if (since < 0.22) for (const d of [-1, 1]) stand(s, 'Effects/Dust/Small', cx + d * (3 + since * 40), h.y + h.drop + 8 - since * 30 + since * since * 130);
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
    // Head out of the door, looking, a little further each moment, and a ghost of it wherever it can reach.
    emerge(s, 'Birds/Cuckoo/Out of its door', wall - d * 10, h.y + 11 + shaking, d, 4 + 6 * clamp(warned / 0.5, 0, 1));
    if (wait < 0.45 || (t * 7) % 1 < 0.6) {
      const bird = art('Birds/Cuckoo/Out of its door');
      faded(s, bird, d > 0 ? wall + h.w - bird.w : wall - h.w, h.y + 11 - bird.h, ghostly(0.3, t), d < 0);
    }
    return;
  }
  const u = beatAt(h.beat!, t) / h.beat!.on;
  const out = Math.round(h.w * (u < 0.75 ? easeOut(clamp(u * 7, 0, 1)) : 1 - (u - 0.75) * 4));
  const back = out - 12;
  if (back > -10) row(s, 'The town/Cuckoo/Spring', d > 0 ? wall - 10 : wall - back, d > 0 ? wall + back : wall + 10, h.y + 8);
  emerge(s, 'Birds/Cuckoo/Out of its door', wall - d * 10, h.y + 11, d, out + 10);
}

function spark(s: Surface, h: Hazard, t: number): void {
  const base = h.y + h.h - COVER;
  const wait = until(h, t);
  if (wait > 0.9) return;
  const live = wait === 0;
  // Its eyes light up first.
  ledge(s, 'The sky/Storm cloud/About to strike', h.x - 1, base, h.w + 2);
  const id = live ? 'The sky/Lightning/Striking' : 'The sky/Lightning/Crackling';
  const half = art(id).w / 2;
  // Two bolts that take turns, as a machine that cannot draw any more of them would.
  if (!style.dots) {
    const first = Math.floor(t * 10) % 2 === 0;
    for (const left of live ? [true, false] : [first]) {
      stand(s, live && left !== first ? 'The sky/Lightning/Crackling' : id, Math.round(h.x + h.w / 2 + (left ? -8 : 8)), base + 2);
    }
    return;
  }
  const rng = new Rng(h.id * 31 + Math.floor(t * (live ? 20 : 10)));
  for (let k = 0; k < (live ? 3 : 1); k++) stand(s, id, clamp(h.x + rng.range(0, h.w), h.x + half, h.x + h.w - half), base + 2, { flip: rng.chance(0.5) });
}

/** A cloud in a mood. Dark right through, so it is never mistaken for the other kind. */
export function paintStorm(s: Surface, p: Plat): void {
  ledge(s, 'The sky/Storm cloud/Calm', p.x, p.y - COVER, p.w);
}

/** Warm air: wavering strokes going up, thinning out at the top. */
export function drawUpdraft(s: Surface, u: Updraft, t: number): void {
  const tall = u.y1 - u.y0;
  const wide = u.x1 - u.x0;
  const stroke = art('The sky/Warm air/Rising streak');
  for (let i = 0; i < tall / 8; i++) {
    const up = mod(t * (62 + (i % 3) * 14) + i * tall * 0.618, tall);
    // Every other one is at an edge, to show how wide it is.
    const x = Math.round(u.x0 + (i % 4 === 0 ? 1 : i % 4 === 2 ? wide - 2 : 4 + mod(i * 0.7549, 1) * (wide - 8)) - stroke.w / 2);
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
}

/** A young branch. `at` gives the height of its top under each x. */
export function drawSapling(s: Surface, p: Plat, at: (x: number) => number): void {
  const { x, w } = p;
  const [base, below] = LEDGES['The tree/Young branch/Bending'];
  const a = lengthened(art('The tree/Young branch/Bending'), w - base);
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
  const leaf: LedgeId = 'The town/Shutter/Open';
  // It turns red as well as rattling.
  if (open) return ledge(s, leaf, x, y + rattle, w, right, undefined, 0, wait < 0.5 ? ALARM : undefined);
  outline(s, leaf, x, y, w);
  const shut = heightened(art('The town/Shutter/Shut'), w - 26);
  s.blit(shut, (right ? x + w - shut.w : x) + rattle, y + 4 - shut.h, { flip: right });
  // Where it will be.
  const ghost = lengthened(art(leaf), w - LEDGES[leaf][0]);
  faded(s, ghost, x + w / 2 - ghost.w / 2, y, wait < 0.6 || style.dots ? ghostly(0.25, t) : 0, right);
}

export function drawFeather(s: Surface, p: Plat, x: number, y: number, t: number): void {
  const feather = art('The sky/Feather/Falling');
  const path = p.path;
  if (path?.kind !== 'fall') return;
  const u = mod(t / path.period + path.phase, 1);
  const present = clamp(Math.min(u, 1 - u) / 0.07, 0, 1);
  const flip = Math.cos(TAU * u * 2) < 0;
  faded(s, feather, Math.round(x + p.w / 2 - feather.w / 2), y, present, flip);
}
