import { mod } from '../../engine/math.ts';
import { BLACK, WHITE } from '../../engine/palette.ts';
import { smooth, SMOOTH } from '../../engine/sprite.ts';
import { CLEAR, outlined, Surface } from '../../engine/surface.ts';
import { art, stand } from './art.ts';
import type { SpriteId } from './art.ts';

export interface EggPose {
  /** Width and height multipliers. The product stays near 1 so the egg keeps its volume. */
  sx: number;
  sy: number;
  /** Shear: positive leans right. Pixels of offset at the crown. */
  lean: number;
  /** Radians. Used for tumbling. */
  spin: number;
  face: number;
  legs: 'stand' | 'run' | 'rise' | 'fall' | 'grip' | 'none' | 'splat';
  /** Run cycle, radians. */
  stride: number;
  eyes: 'open' | 'shut' | 'wide' | 'dizzy' | 'none';
  /** Where the egg is looking, -1 to 1 each way. */
  gazeX: number;
  gazeY: number;
  cracks: number;
}

export const restPose = (): EggPose => ({
  sx: 1, sy: 1, lean: 0, spin: 0, face: 1, legs: 'stand', stride: 0, eyes: 'open', gazeX: 0, gazeY: 0, cracks: 0,
});

/** The sprite is drawn on demand into a small square; feet stand on (ANCHOR_X, ANCHOR_Y). */
export const EGG_BOX = 40;
export const EGG_X = 20;
export const EGG_Y = 32;

/** Size of the shell inside its edge: eyes are placed by it. */
const W = 5.7;
const H = 13;
const LEG = 3;

/** The shell without its black edge, which goes back on once the egg has been squashed and spun. */
function peeled(a: Surface): Surface {
  const s = new Surface(a.w, a.h);
  for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) {
    const c = a.get(x, y);
    const edge = [a.get(x - 1, y), a.get(x + 1, y), a.get(x, y - 1), a.get(x, y + 1)].includes(CLEAR);
    if (c !== BLACK || !edge) s.set(x, y, c);
  }
  return s;
}

/** A moving egg is drawn a touch narrower than the sprite, or rounding gives it a bump on one side. */
const SLIM = 6 / W;

let shell: { from: Surface[]; flat: Surface; big: Surface } | null = null;

const CRACKS: readonly SpriteId[] = ['The egg/Crack/First', 'The egg/Crack/Second', 'The egg/Crack/Third', 'The egg/Crack/Fourth', 'The egg/Crack/Fifth'];

/** The shell with its first `n` cracks, and a smooth copy to squash and spin. */
function cracked(n: number): { flat: Surface; big: Surface } {
  const from = [art('The egg/Egg/Shell'), ...CRACKS.slice(0, n).map((id) => art(id))];
  if (shell?.from.length === from.length && from.every((a, i) => a === shell!.from[i])) return shell;
  const flat = peeled(from[0]!);
  for (const c of from.slice(1)) {
    // Lined up by the middle of the bottom edge, like everything else.
    const dx = Math.round((flat.w - c.w) / 2);
    const dy = flat.h - c.h;
    for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) {
      const colour = c.get(x, y);
      if (colour !== CLEAR && flat.get(x + dx, y + dy) === WHITE) flat.set(x + dx, y + dy, colour);
    }
  }
  shell = { from, flat, big: smooth(flat) };
  return shell;
}

export function drawEgg(p: EggPose): Surface {
  const s = new Surface(EGG_BOX, EGG_BOX).at(EGG_X, EGG_Y);
  const w = W * p.sx;
  const h = H * p.sy;
  const legRoom = p.legs === 'none' ? 0 : p.legs === 'splat' ? 0 : LEG;
  // The body pivots about its middle when it tumbles.
  const midY = -legRoom - h / 2;
  const cos = Math.cos(-p.spin);
  const sin = Math.sin(-p.spin);

  const place = (u: number, v: number): [number, number] => {
    // Shell coordinates to sprite pixels.
    const lx = u * w + p.lean * v;
    const ly = -(v - 0.5) * h;
    return [lx * cos + ly * sin, midY - lx * sin + ly * cos];
  };

  legs(s, p);

  const { flat, big } = cracked(p.cracks);
  // At rest the sprite is copied as it is; otherwise pixels come from the smooth copy.
  const resting = p.spin === 0 && Math.abs(p.sx - 1) < 0.04 && Math.abs(p.sy - 1) < 0.04 && Math.abs(p.lean) < 0.4;
  if (resting) s.blit(flat, -flat.w / 2, 1 - legRoom - flat.h);
  else for (let y = -EGG_Y; y < EGG_BOX - EGG_Y; y++) {
    for (let x = -EGG_X; x < EGG_BOX - EGG_X; x++) {
      const dx = x + 0.5;
      const dy = y + 0.5 - midY;
      const rx = dx * cos - dy * sin;
      const v = 0.5 - (dx * sin + dy * cos) / h;
      const c = big.get((flat.w / 2 + ((rx - p.lean * v) / p.sx) * SLIM) * SMOOTH, (flat.h - 1 - v * H) * SMOOTH);
      if (c !== CLEAR) s.set(x, y, c);
    }
  }

  if (p.eyes !== 'none') {
    const [cx, cy] = place((p.face * 0.3) + p.gazeX * 0.16, 0.56 + p.gazeY * 0.06);
    stand(s, EYES[p.eyes], Math.round(cx - 0.5) + 0.5, Math.round(cy - 0.5) + 2);
  }
  return outlined(s, BLACK);
}

const EYES = {
  open: 'The egg/Eyes/Open', shut: 'The egg/Eyes/Shut', wide: 'The egg/Eyes/Wide', dizzy: 'The egg/Eyes/Dizzy',
} satisfies Record<string, SpriteId>;

const STEPS = [1, 2, 3, 4] as const;
/** Both legs look the same, so a stride repeats every half turn. */
const step = (stride: number): (typeof STEPS)[number] => STEPS[mod(Math.round((stride / Math.PI) * 4), 4)]!;

function legs(s: Surface, p: EggPose): void {
  if (p.legs === 'none') return;
  if (p.legs === 'splat') return stand(s, 'The egg/Legs/Splat', 0, -1);
  const id: SpriteId = p.legs === 'run' ? `The egg/Legs/Running ${step(p.stride)}`
    : p.legs === 'fall' ? `The egg/Legs/Falling ${step(p.stride)}`
    : p.legs === 'rise' ? 'The egg/Legs/Jumping'
    : p.legs === 'grip' ? 'The egg/Legs/Holding on' : 'The egg/Legs/Standing';
  stand(s, id, 0, 1, { flip: p.face < 0 });
}

/** Shell halves, for the last scene. */
export const SHELL_TOP: SpriteId = 'The egg/Broken shell/Top';
export const SHELL_BOTTOM: SpriteId = 'The egg/Broken shell/Bottom';
