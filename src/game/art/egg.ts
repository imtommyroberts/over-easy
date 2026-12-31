import { clamp } from '../../engine/math.ts';
import { BLACK, DIM, WHITE, YOLK } from '../../engine/palette.ts';
import { outlined, Surface } from '../../engine/surface.ts';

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

const W = 5.7;
const H = 13;
const LEG = 3;

/** Half-width of an egg at height `v` (0 at the base, 1 at the crown). */
function profile(v: number): number {
  const k = v < 0.42 ? (v - 0.42) / 0.42 : (v - 0.42) / 0.58;
  return k * k >= 1 ? 0 : Math.sqrt(1 - k * k);
}

/** Hairlines, in shell coordinates: x in half-widths, y in heights. Kept short and clear of the face. */
const CRACKS: readonly (readonly [number, number])[][] = [
  [[0.95, 0.3], [0.6, 0.36], [0.5, 0.26], [0.2, 0.3]],
  [[-0.3, 1], [-0.2, 0.86], [-0.42, 0.8]],
  [[-0.95, 0.42], [-0.66, 0.36], [-0.56, 0.26], [-0.3, 0.28]],
  [[0.75, 0.86], [0.42, 0.88], [0.34, 0.8]],
  [[0, 0], [0.02, 0.12], [-0.2, 0.16], [-0.12, 0.26]],
];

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

  legs(s, p, legRoom);

  for (let y = -30; y < 6; y++) {
    for (let x = -18; x < 18; x++) {
      const dx = x + 0.5;
      const dy = y + 0.5 - midY;
      const rx = dx * cos - dy * sin;
      const ry = dx * sin + dy * cos;
      const v = 0.5 - ry / h;
      if (v < 0 || v > 1) continue;
      const half = profile(v) * w;
      if (Math.abs(rx - p.lean * v) <= half) s.set(x, y, WHITE);
    }
  }

  const dot = (x: number, y: number, c: number): void => {
    if (s.get(Math.round(x), Math.round(y)) === WHITE) s.set(Math.round(x), Math.round(y), c);
  };
  for (const line of CRACKS.slice(0, p.cracks)) {
    for (let i = 0; i + 1 < line.length; i++) {
      const [ax, ay] = place(...line[i]!);
      const [bx, by] = place(...line[i + 1]!);
      const n = Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(by - ay))) + 1;
      for (let k = 0; k <= n; k++) dot(ax + ((bx - ax) * k) / n - 0.5, ay + ((by - ay) * k) / n - 0.5, DIM);
    }
  }

  if (p.eyes !== 'none') {
    const [cx, cy] = place((p.face * 0.3) + p.gazeX * 0.16, 0.56 + p.gazeY * 0.06);
    const ex = Math.round(cx - 0.5);
    const ey = Math.round(cy - 0.5);
    for (const side of [-1, 1]) {
      const x = ex + (side < 0 ? -2 : 2);
      if (p.eyes === 'open') s.rect(x, ey - 1, 1, 3, BLACK);
      else if (p.eyes === 'wide') {
        s.rect(x, ey - 2, 1, 4, BLACK);
        s.rect(x + side, ey - 1, 1, 2, BLACK);
      } else if (p.eyes === 'shut') s.rect(x - (side < 0 ? 1 : 0), ey + 1, 2, 1, BLACK);
      else {
        s.set(x - 1, ey - 1, BLACK);
        s.set(x + 1, ey - 1, BLACK);
        s.set(x, ey, BLACK);
        s.set(x - 1, ey + 1, BLACK);
        s.set(x + 1, ey + 1, BLACK);
      }
    }
  }
  return outlined(s, BLACK);
}

function legs(s: Surface, p: EggPose, room: number): void {
  if (!room) {
    if (p.legs === 'splat') {
      s.rect(-9, -2, 4, 1, YOLK);
      s.rect(5, -2, 4, 1, YOLK);
      s.rect(-10, -3, 1, 2, YOLK);
      s.rect(9, -3, 1, 2, YOLK);
    }
    return;
  }
  const f = p.face;
  for (const side of [-1, 1]) {
    const phase = p.stride + (side > 0 ? Math.PI : 0);
    const hipX = side * 2;
    let fx = side * 2;
    let fy = 0;
    if (p.legs === 'run') {
      fx = Math.sin(phase) * 4.4;
      fy = -Math.max(0, Math.cos(phase)) * 2.6;
    } else if (p.legs === 'rise') {
      fx = side * 1.6 - f * 1.6;
      fy = side > 0 ? 1 : -0.4;
    } else if (p.legs === 'fall') {
      fx = side * 3.6 + Math.sin(phase * 2) * 1.2;
      fy = -1 + Math.cos(phase * 2) * 1.2;
    } else if (p.legs === 'grip') {
      fx = f * 4;
      fy = side > 0 ? -0.5 : -3.5;
    }
    const kx = Math.round(clamp(fx, -7, 7));
    const ky = Math.round(fy) - 1;
    s.line(hipX - (hipX > 0 ? 1 : 0), -room - 1, kx, ky, YOLK);
    s.rect(f > 0 ? kx : kx - 1, ky, 2, 1, YOLK);
  }
}

/** Shell halves and the chick, for the last scene. */
export function drawShellTop(): Surface {
  const s = new Surface(20, 14).at(10, 12);
  for (let y = -9; y < 0; y++) {
    const v = 0.5 + ((-y - 0.5) / 9) * 0.5;
    const half = profile(v) * W;
    const jag = y === -1 ? 1 : 0;
    for (let x = -8; x < 8; x++) if (Math.abs(x + 0.5) <= half && !(jag && x % 3 === 0)) s.set(x, y, WHITE);
  }
  return outlined(s, BLACK);
}

export function drawShellBottom(): Surface {
  const s = new Surface(20, 14).at(10, 10);
  for (let y = -7; y < 0; y++) {
    const v = (-y - 0.5) / 13;
    const half = profile(v) * W;
    const jag = y === -7;
    for (let x = -8; x < 8; x++) if (Math.abs(x + 0.5) <= half && !(jag && x % 3 !== 0)) s.set(x, y, WHITE);
  }
  return outlined(s, BLACK);
}
