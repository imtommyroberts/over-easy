import { clamp, mod } from '../../engine/math.ts';
import type { Surface } from '../../engine/surface.ts';
import { art, stand } from '../art/art.ts';
import type { SpriteId } from '../art/art.ts';
import type { Sock, Wind } from '../level/types.ts';
import { brewing, gale } from '../sim.ts';

/** `t` must be the simulation's own clock in here, or the warning comes at the wrong time. */

const at = (winds: readonly Wind[], y: number): Wind | undefined => winds.find((w) => y >= w.y0 && y <= w.y1);

/** A sock on a stick: limp in the calm, stirring before a gust, and straight out while it blows. */
export function drawSock(s: Surface, sock: Sock, winds: readonly Wind[], t: number): void {
  const stick = art('The sky/Odd sock/Stick');
  stand(s, 'The sky/Odd sock/Stick', sock.x, sock.y);
  const w = at(winds, sock.y);
  const blowing = w ? gale(w, t) : 0;
  const soon = w ? brewing(w, t) : 0;
  let pose: SpriteId = 'The sky/Odd sock/Hanging';
  if (blowing > 0.4) pose = mod(t * 9, 2) < 1 ? 'The sky/Odd sock/Flying 1' : 'The sky/Odd sock/Flying 2';
  // It lifts, drops back, and lifts further.
  else if (soon > 0.45) pose = mod(t * 6, 2) < 1 ? 'The sky/Odd sock/Stirring 1' : 'The sky/Odd sock/Stirring 2';
  else if (blowing > 0.05 || (soon > 0 && mod(t * 6, 2) < 1)) pose = 'The sky/Odd sock/Stirring 1';
  stand(s, pose, sock.x, sock.y - stick.h + art(pose).h, { flip: !!w && w.force < 0 });
}

/** How far apart the curls of wind are, from top to bottom. */
const ROWS = 46;

/** Curls of wind: gathering at the side the next gust will come from, and then crossing the screen with it. */
export function drawGust(s: Surface, w: Wind, t: number, view: { left: number; right: number; top: number; bottom: number }): void {
  const soon = brewing(w, t);
  const blowing = gale(w, t);
  if (!soon && !blowing) return;
  const dir = w.force < 0 ? -1 : 1;
  const from = dir > 0 ? view.left : view.right;
  const age = mod(t / w.period + w.phase, 1) * w.period;
  for (let row = Math.floor(Math.max(view.top, w.y0) / ROWS); row * ROWS < Math.min(view.bottom, w.y1); row++) {
    // Neither in line with each other nor all at once.
    const y = row * ROWS + mod(row * 0.618, 1) * 24;
    if (y < w.y0 + 10 || y > w.y1) continue;
    const late = mod(row * 0.382, 1);
    if (soon) {
      const k = clamp(soon * 1.5 - late * 0.5, 0, 1);
      if (k <= 0) continue;
      const id = k < 0.35 ? 'Effects/Gust/Gathering 1' : 'Effects/Gust/Gathering 2';
      stand(s, id, from + dir * (8 + k * 16 + Math.round(Math.sin(t * 20 + row * 2))), y, { flip: dir < 0 });
      continue;
    }
    const gone = age - late * 0.35;
    for (let again = 0; again < 3; again++) {
      const x = 24 + Math.max(again ? -1 : 0, gone - again * 0.75) * 330;
      if (x < 24 || x > view.right - view.left + 20 || (again && blowing < 0.5 && x < 60)) continue;
      stand(s, 'Effects/Gust/Blowing', from + dir * x, y + again * 19, { flip: dir < 0 });
    }
  }
}
