import type { DancePose } from './art/player.ts';

/** Two steps of the tune that plays at home. */
export const BEAT = 0.6;

export interface Step {
  /** Pixels from the middle of the dance floor, and off the ground. */
  x: number;
  hop: number;
  pose: DancePose;
  flip: boolean;
}

const arc = (u: number): number => 4 * u * (1 - u);

/**
 * Eight beats, over and over: two steps right, two steps left, a wiggle, a crouch, and a twirl in the
 * air. `gentle` leaves out the wiggle and the twirl, for people who ask for less motion.
 */
export function danceStep(beats: number, gentle = false): Step {
  const at = ((beats % 8) + 8) % 8;
  const beat = Math.floor(at);
  const u = at - beat;
  if (beat < 4 || gentle) {
    const right = beat % 4 < 2;
    const from = [-8, 0, 8, 0][beat % 4]!;
    // Travel early in the beat, then hold the pose until the next one.
    const go = Math.min(1, u / 0.55);
    return { x: from + (right ? 8 : -8) * go, hop: go < 1 ? arc(go) * (gentle ? 2 : 4) : 0, pose: go < 1 ? 'idle' : 'point', flip: right === (beat % 2 === 0) };
  }
  if (beat < 6) {
    const side = Math.floor(u * 4) % 2 === 0;
    return { x: -8 + (side ? 1 : -1), hop: 0, pose: 'point', flip: side };
  }
  if (beat === 6) return u < 0.5 ? { x: -8, hop: 0, pose: 'duck', flip: false } : twirl((u - 0.5) / 1.1);
  return u < 0.6 ? twirl((u + 0.5) / 1.1) : { x: -8, hop: 0, pose: u < 0.72 ? 'duck' : 'cheer', flip: false };
}

function twirl(u: number): Step {
  const quarter = Math.floor(u * 8) % 4;
  return { x: -8, hop: arc(u) * 10, pose: (['cheer', 'side', 'back', 'side'] as const)[quarter]!, flip: quarter === 3 };
}
