/** Every number that decides how the game feels lives here. Distances are pixels, times are seconds. */

export const HZ = 120;
export const DT = 1 / HZ;

/** The player's collision box. Its origin is the point between its feet. */
export const BODY = { half: 4, height: 14 };

export const RUN = {
  speed: 112,
  /** Standstill to full speed in 75 ms, full speed to standstill in 50 ms: it stops where you ask. */
  accel: 1500,
  turn: 2800,
  stop: 2240,
  airAccel: 1050,
  airTurn: 1650,
  airStop: 760,
};

const HEIGHT = 46;
const APEX_TIME = 0.34;

export const JUMP = {
  gravity: (2 * HEIGHT) / APEX_TIME ** 2,
  speed: (2 * HEIGHT) / APEX_TIME,
  /** Falling is heavier than rising, so landings feel decisive. */
  fall: 1.5,
  /** Gravity eases off around the top of a held jump: a moment to aim. */
  apexSpeed: 42,
  apex: 0.5,
  /** Letting go early pulls the egg down sooner, but on a curve rather than a jolt. */
  release: 2.7,
  maxFall: 330,
  /** You may still jump this long after running off an edge... */
  coyote: 0.09,
  /** ...and press this long before landing. */
  buffer: 0.13,
  /** Miss a ledge by this much and the egg scrambles up anyway. */
  scramble: 5,
  /** Clip a corner with your head by this much and you slide round it. */
  corner: 5,
};

export const KICK = {
  out: 150,
  up: 252,
  /** The first moments after a kick belong to the kick. */
  lock: 0.11,
  grace: 0.1,
  reach: 2,
  /** Kicking the same wall again and again gets you nowhere. */
  fade: [1, 0.6, 0.3],
  gripSpeed: 74,
  grip: 1500,
};

export const FALL = {
  /** Drops longer than this knock the wind out of you... */
  splat: 150,
  stun: 0.42,
  /** ...and landing this far below where you last stood counts as a fall. */
  counts: 56,
};

export const CRUMBLE = { hold: 0.55, gone: 2.4 };

export const BEND = {
  /** A sapling's tip gives way this fast under an egg, and springs back this fast without one. */
  give: 24,
  back: 46,
  /** How the bend is spread along it: at 1 it tips like a plank, and above that only the far end gives way. */
  curve: 1.4,
};

export const KNOCK = {
  out: 125,
  up: 135,
  /** Dazed for a moment, then safe for a little longer. */
  lock: 0.24,
  mercy: 0.8,
  /** Hazards are kinder than they look: this much is shaved off each side of the egg. */
  trim: 1.5,
};

export const UPDRAFT = { speed: 92, pull: 1500 };

/** The wind keeps time, and takes no notice of the egg: calm, then a warning, then a gust. */
export const WIND = {
  /** Share of each round spent blowing. */
  blow: 0.4,
  /** Seconds of warning before each gust. */
  warn: 1.5,
  swell: 0.35,
  fade: 0.5,
  /** At the top and bottom of a windy stretch it thins out over this distance. */
  edge: 36,
};

/** Seconds of warning before a cuckoo comes out. */
export const CUCKOO_WARN = 1.1;

export const SECTION_SECONDS = 180;
