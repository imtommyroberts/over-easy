import type { Particle, Particles } from '../../engine/particles.ts';
import { clamp } from '../../engine/math.ts';
import type { Surface } from '../../engine/surface.ts';
import { art, stand, strand } from '../art/art.ts';
import type { SpriteId } from '../art/art.ts';

const SPECKS = ['Tiny', 'Small', 'Medium', 'Large'] as const;
const RINGS = [1, 2, 3, 4, 5] as const;

/** Dust, leaves and gusts. The sprites give the shape and each particle its own colour. */
export function drawDust(s: Surface, dust: Particles, front: boolean): void {
  for (const p of dust.list) {
    if (p.front !== front) continue;
    if (p.kind === 'streak') streak(s, p);
    else {
      const id = shape(p);
      const a = art(id);
      // Placed by the middle, so that shrinking and growing happen on the spot.
      stand(s, id, p.x, p.y + a.h / 2, { solid: p.colour });
    }
  }
}

function shape(p: Particle): SpriteId {
  const u = p.age / p.life;
  if (p.kind === 'leaf') return Math.sin(p.age * 5 + p.seed) > 0 ? 'Effects/Loose leaf/Right' : 'Effects/Loose leaf/Left';
  if (p.kind === 'feather') {
    const tilt = Math.round(Math.sin(p.age * 5 + p.seed) * 1.4);
    return tilt > 0 ? 'Effects/Loose feather/Dipping' : tilt < 0 ? 'Effects/Loose feather/Rising' : 'Effects/Loose feather/Level';
  }
  if (p.kind === 'ring') return `Effects/Bounce ring/Growing ${RINGS[clamp(Math.floor(u * 5), 0, 4)]!}`;
  return `Effects/Dust/${SPECKS[clamp(Math.round(p.size * (1 - u)), 1, 4) - 1]!}`;
}

function streak(s: Surface, p: Particle): void {
  const k = 0.05 * p.size;
  strand(s, 'Effects/Gust/Streak', p.x, p.y, p.x - p.vx * k, p.y - p.vy * k, p.colour);
}
