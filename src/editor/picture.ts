/** Draws a climb the way the game does, but holding still, with everything in its own place. */
import { drawText } from '../game/art/font.ts';
import { DIM, LINE } from '../engine/palette.ts';
import { CLEAR, Surface } from '../engine/surface.ts';
import { art } from '../game/art/art.ts';
import type { SpriteId } from '../game/art/art.ts';
import type { LayerKey } from '../game/art/layers.ts';
import { HATS, SPARROW } from '../game/art/birds.ts';
import { SPRITES } from '../game/art/sprites.ts';
import { Cast } from '../game/cast.ts';
import { buildLevel, CLIMBS } from '../game/level/index.ts';
import { KINDS } from '../game/level/things.ts';
import type { Box, Line, Thing } from '../game/level/things.ts';
import type { Hazard, Level, Plat } from '../game/level/types.ts';
import { FIELD } from '../game/level/types.ts';
import { paintDecor } from '../game/paint/decor.ts';
import { drawHazard, drawUpdraft } from '../game/paint/hazards.ts';
import { Props } from '../game/paint/props.ts';
import { paintSection } from '../game/paint/scenery.ts';
import { drawSock } from '../game/paint/wind.ts';
import { pathAt, Sim } from '../game/sim.ts';

/** How much is shown either side of the field, above the finish and below the floor. */
export const PAD = 24;
export const ABOVE = 70;
export const BELOW = 30;

/** A moment when this is out, and not about to go away. */
function showing(p: Plat): number {
  if (p.path?.kind === 'fall') return 0.15 * p.path.period;
  return p.beat ? (0.02 - p.beat.phase) * p.beat.period : 0;
}
const happening = (h: Hazard): number => (h.beat ? (h.beat.on * 0.4 - h.beat.phase) * h.beat.period : 0);

/** Everything in a climb that the scenery does not already include. */
function drawPieces(s: Surface, level: Level, sim: Sim, climb: number): void {
  const props = new Props(sim);
  const at = { x: 0, y: 0 };
  const { floor, top } = level.sections[climb]!;
  for (const u of level.updrafts) if (u.y1 <= floor && u.y0 >= top) drawUpdraft(s, u, 0);
  for (const p of level.plats) {
    if (p.section !== climb || p.kind === 'still') continue;
    sim.t = showing(p);
    // Things that sway or go up and down are shown where they were put. Lines of things are strung out.
    if (p.path?.kind === 'loop' || p.path?.kind === 'fall') pathAt(p, p.path, sim.t, at);
    else Object.assign(at, { x: p.x, y: p.y });
    sim.px[p.id] = at.x;
    sim.py[p.id] = at.y;
    sim.gone[p.id] = 0;
    props.draw(s, p, 0);
  }
  for (const h of level.hazards) if (h.section === climb) drawHazard(s, h, happening(h));
  // Caught in the middle of a gust, as far as there is one.
  for (const sock of level.socks) {
    const w = level.winds.find((q) => sock.y >= q.y0 && sock.y <= q.y1);
    if (sock.y <= floor && sock.y >= top) drawSock(s, sock, level.winds, w ? (0.2 - w.phase) * w.period : 0);
  }
  // Wind comes and goes in the game, so it is marked down the sides instead.
  for (const w of level.winds) {
    if (w.y1 > floor || w.y0 < top) continue;
    for (let y = Math.ceil(w.y0) + 4; y < w.y1 - 6; y += 16) for (const x of [-14, FIELD + 5]) drawText(s, w.force < 0 ? '\u2190' : '\u2192', x, y, LINE);
  }
}

/**
 * A whole climb. World y runs from `top` down. What is in the other layers is shown where it will be when that
 * height is in the middle of the screen. Only the layers in `shown` are drawn.
 */
export function drawClimb(all: readonly (readonly Line[])[], climb: number, shown: ReadonlySet<LayerKey>): Surface {
  const level = buildLevel(all);
  const sec = level.sections[climb]!;
  const h = sec.floor - sec.top + ABOVE + BELOW;
  const make = (): Surface => new Surface(FIELD + PAD * 2, h).at(PAD, ABOVE - sec.top);
  const out = make();
  if (shown.has('backdrop')) paintDecor(level, climb, 'backdrop', out);
  if (shown.has('midground')) paintDecor(level, climb, 'midground', out);
  if (shown.has('gameplay')) out.blit(drawGameplay(level, climb, make), -PAD, sec.top - ABOVE);
  if (shown.has('foreground')) paintDecor(level, climb, 'foreground', out);
  return out;
}

function drawGameplay(level: Level, climb: number, make: () => Surface): Surface {
  const sec = level.sections[climb]!;
  const s = make();
  const front = make();
  paintSection(level, climb, s, front);
  const sim = new Sim(level);
  drawPieces(s, level, sim, climb);
  new Cast(level, sim).draw(s, 0.5, sec.top - ABOVE, sec.floor + BELOW, null, false);
  front.at(0, 0);
  s.at(0, 0).blit(front, 0, 0);
  return s;
}

const thumbs = new Map<string, Surface>();

/** One thing by itself, cut out. */
export function drawThing(t: Thing, climb: number): Surface {
  const key = `${climb} ${t.look} ${t.s.art ?? ''}`;
  let out = thumbs.get(key);
  if (!out) thumbs.set(key, (out = cutOut(t, climb)));
  return out;
}

function cutOut(t: Thing, climb: number): Surface {
  if (t.look === 'decor') return art(t.s.art as SpriteId);
  if (t.look === 'bird') {
    const s = new Surface(24, 30);
    s.blit(SPARROW.stand, 12 - SPARROW.stand.w / 2, 26 - SPARROW.stand.h);
    s.blit(HATS.cap, 12.8 - HATS.cap.w / 2, 18 - HATS.cap.h);
    return trimmed(s);
  }
  if (t.look === 'gust') {
    const s = new Surface(60, 40);
    [[4, 6, 40], [16, 14, 36], [2, 22, 44], [20, 30, 24]].forEach(([x, y, w]) => s.rect(x!, y!, w!, 2, DIM));
    drawText(s, '\u2192', 48, 11, LINE);
    return trimmed(s);
  }
  // Up in the air and clear of the walls, where nothing else is.
  const level = buildLevel(CLIMBS.map((_, i) => (i === climb ? [t] : [])));
  const sec = level.sections[climb]!;
  const box = KINDS.get(t.look)!.box(t);
  const mid = t.look === 'geese' ? 100 : box.x + box.w / 2;
  const s = new Surface(200, 110).at(100 - mid, 30 - (sec.floor - box.top));
  const front = new Surface(200, 110).at(s.ox, s.oy);
  paintSection(level, climb, s, front, false);
  drawPieces(s, level, new Sim(level), climb);
  front.at(0, 0);
  s.at(0, 0).blit(front, 0, 0);
  // Poles and strings can go on for ever, so stop a little past the thing itself.
  const deep = Math.min(110, 30 + Math.min(box.tall, 56) + 8);
  for (let y = deep; y < s.h; y++) s.rect(0, y, s.w, 1, CLEAR);
  return trimmed(s);
}

function trimmed(s: Surface): Surface {
  let [x0, y0, x1, y1] = [s.w, s.h, 0, 0];
  for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
    if (s.data[y * s.w + x] === CLEAR) continue;
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x + 1);
    y1 = Math.max(y1, y + 1);
  }
  const out = new Surface(Math.max(1, x1 - x0), Math.max(1, y1 - y0));
  out.blit(s, -x0, -y0);
  return out;
}

/** Where a thing is, for pointing at it. */
export function boxOf(t: Thing): Box {
  if (t.look === 'decor' && t.s.art! in SPRITES) {
    const a = art(t.s.art as SpriteId);
    return { x: t.n.x! - a.w / 2, top: t.n.h! + a.h, w: a.w, tall: a.h };
  }
  return KINDS.get(t.look)!.box(t);
}
