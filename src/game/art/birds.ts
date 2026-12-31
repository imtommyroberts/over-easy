import { CLEAR, Surface } from '../../engine/surface.ts';
import { art, stand } from './art.ts';
import type { SpriteId } from './art.ts';

/** One pixel of margin all round: where birds stand was measured with it. */
function bordered(id: SpriteId): Surface {
  const a = art(id);
  const out = new Surface(a.w + 2, a.h + 2);
  out.blit(a, 1, 1);
  return out;
}

/** The owl who explains things. */
export const OWL = {
  idle: bordered('Birds/Owl/Idle'),
  blink: bordered('Birds/Owl/Blinking'),
  talk: bordered('Birds/Owl/Talking'),
};

export const MAYOR = {
  idle: bordered('Birds/Mayor/Idle'),
  blink: bordered('Birds/Mayor/Blinking'),
  talk: bordered('Birds/Mayor/Talking'),
};

/** The rooster on the weathervane. */
export const ROOSTER = {
  idle: bordered('Birds/Rooster/Idle'),
  blink: bordered('Birds/Rooster/Blinking'),
  talk: bordered('Birds/Rooster/Talking'),
  crow: bordered('Birds/Rooster/Crowing'),
};

export const SPARROW = {
  stand: bordered('Birds/Sparrow/Standing'),
  peck: bordered('Birds/Sparrow/Pecking'),
  flapUp: bordered('Birds/Sparrow/Wings up'),
  flapDown: bordered('Birds/Sparrow/Wings down'),
};

/** The jay who drops acorns. */
export const JAY = { watch: bordered('Birds/Jay/Watching'), drop: bordered('Birds/Jay/Letting go') };

/** Hats for the townsfolk, placed on a sparrow's head. */
export const HATS = {
  bowler: art('Birds/Hats/Bowler'),
  bonnet: art('Birds/Hats/Bonnet'),
  chef: art('Birds/Hats/Chef'),
  cap: art('Birds/Hats/Cap'),
};

export const WOODPECKER = [bordered('Birds/Woodpecker/Resting'), bordered('Birds/Woodpecker/Pecking')];

/** The stork, off duty. */
export const STORK_STAND = {
  idle: bordered('Birds/Stork/Idle'),
  blink: bordered('Birds/Stork/Blinking'),
  talk: bordered('Birds/Stork/Talking'),
};

// ---------------------------------------------------------------- big flyers, a body and two wings

const BEATS = ['up', 'half up', 'level', 'half down', 'down'] as const;
/** The wing drawing for a `lift` from -1 (down) to 1 (up). */
const beat = (lift: number): (typeof BEATS)[number] => BEATS[Math.round((1 - lift) * 2)]!;

export const STORK_X = 52;
export const STORK_Y = 36;

/** The stork, flying right. Origin is the tip of the beak's hook, where the bundle hangs. */
export function drawStork(flap: number, holding = false): Surface {
  const s = new Surface(74, 72).at(STORK_X, STORK_Y);
  const lift = Math.sin(flap);
  const bob = Math.round(-Math.cos(flap) * 1.5);
  stand(s, `Birds in flight/Stork/Far wing ${beat(lift)}`, -23.5, 19 + bob);
  stand(s, 'Birds in flight/Stork/Body', -16.5, 7 + bob);
  stand(s, `Birds in flight/Stork/Near wing ${beat(lift)}`, -26, 25 + bob);
  if (holding) stand(s, 'Birds in flight/Stork/Sling', 16.5, 24);
  return s;
}

export const GOOSE_X = 26;
export const GOOSE_Y = 24;

/** A goose, flying right. Origin is the middle of its back, which is where you stand. */
export function drawGoose(flap: number): Surface {
  const s = new Surface(56, 48).at(GOOSE_X, GOOSE_Y);
  const lift = Math.sin(flap);
  stand(s, `Birds in flight/Goose/Far wing ${beat(lift)}`, -0.5, 14);
  stand(s, 'Birds in flight/Goose/Body', 4.5, 10);
  if (lift >= 0.25) return s;
  const back = [0, 1].map((y) => Array.from({ length: 26 }, (_, i) => s.get(i - 13, y)));
  stand(s, `Birds in flight/Goose/Near wing ${beat(lift)}`, -4, 18);
  // A flat back, whatever the wings are doing.
  back.forEach((row, y) => row.forEach((c, i) => c !== CLEAR && s.set(i - 13, y, c)));
  return s;
}

/** The chick who was in there all along. */
export const CHICK = {
  idle: art('Birds/Chick/Idle'),
  cheer: art('Birds/Chick/Cheering'),
  /** One wing up, one down. */
  point: art('Birds/Chick/Pointing'),
  /** Facing right, halfway through a twirl. */
  side: art('Birds/Chick/Sideways'),
  back: art('Birds/Chick/From behind'),
  /** Knees bent, eyes shut. */
  duck: art('Birds/Chick/Ducking'),
};
export type ChickPose = keyof typeof CHICK;
