export type PlatKind = 'still' | 'crumble' | 'bounce' | 'rope' | 'mover' | 'bend' | 'timed';

/** On for the first `on` of every period (a fraction), off for the rest. */
export interface Beat {
  period: number;
  phase: number;
  on: number;
}

/** Where a moving platform is, as a pure function of time. */
export type Path =
  /** Gentle back-and-forth about the platform's own position. */
  | { kind: 'sway'; ax: number; ay: number; period: number; phase: number }
  /** Flies one way and wraps round between x0 and x1, gaining `climb` over the crossing. */
  | { kind: 'loop'; x0: number; x1: number; speed: number; bob: number; climb: number }
  /** Rises by `rise`, waits, comes back, waits. */
  | { kind: 'lift'; rise: number; period: number; phase: number }
  /** Drifts down by `drop`, swaying `ax` either side, then starts again at the top. */
  | { kind: 'fall'; drop: number; ax: number; period: number; phase: number }
  /** Goes round a wheel, clockwise, staying level. The platform's own position is at the hub. */
  | { kind: 'round'; r: number; period: number; phase: number };

export interface Plat {
  id: number;
  kind: PlatKind;
  /** Solid things block on every side. Everything else can be jumped up through. */
  solid: boolean;
  /** Top-left corner and size, y down. `y` is the surface you stand on. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Tells the painter what this is. */
  look: string;
  side: 'l' | 'r' | '';
  section: number;
  /** Launch speed for `bounce`. */
  power: number;
  /** How far a `rope` hangs in the middle, or the tip of a `bend` gives way. */
  sag: number;
  /** Pulls whoever stands on it along at this speed. */
  run: number;
  /** When a `timed` platform is there to stand on. */
  beat: Beat | null;
  path: Path | null;
  /** Reaching this platform completes section `goal`. */
  goal: number;
  /** Picks between the ways it can look. Nothing to do with how it behaves. */
  seed: number;
}

/** A band of sky with a sideways gust in it. */
export interface Wind {
  /** Top and bottom, y down. */
  y0: number;
  y1: number;
  /** Pixels per second at full gust; negative blows left. */
  force: number;
  period: number;
  phase: number;
}

/** Something that knocks the egg flying. A box, live only on its beat. */
export interface Hazard {
  id: number;
  look: 'bramble' | 'acorn' | 'cuckoo' | 'spark';
  section: number;
  /** Top-left corner and size, y down. An acorn's box is where it starts from. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Which way it shoves: -1, 1, or 0 for away from its middle. */
  dir: number;
  beat: Beat | null;
  /** How far it falls, gathering speed, while its beat is on. */
  drop: number;
  /** Picks between the ways it can look. */
  seed: number;
}

/** A column of warm air that carries a jumping egg up. */
export interface Updraft {
  x0: number;
  x1: number;
  /** Top and bottom, y down. */
  y0: number;
  y1: number;
}

export interface Section {
  /** Floor and finish heights, y down (so `top` is smaller). */
  floor: number;
  top: number;
  spawnX: number;
}

/** One of the locals. `x` is between its feet. */
export interface Bird {
  x: number;
  y: number;
  /** 1 looks right, -1 left. */
  face: number;
  /** 'none' for bareheaded. */
  hat: string;
  line: string;
}

/** Which layer a decoration is in. Those in the gameplay layer are behind the egg (`back`) or in front of it. */
export type DecorLayer = 'backdrop' | 'midground' | 'back' | 'front' | 'foreground';

/** A sprite that does nothing, placed by the middle of its bottom edge. */
export interface Decor {
  art: string;
  section: number;
  x: number;
  y: number;
  flip: boolean;
  layer: DecorLayer;
}

/** A sock on a stick, to show what the wind is up to. `x` is the stick. */
export interface Sock {
  x: number;
  y: number;
}

export interface Level {
  plats: Plat[];
  winds: Wind[];
  socks: Sock[];
  hazards: Hazard[];
  updrafts: Updraft[];
  sections: Section[];
  birds: Bird[];
  decor: Decor[];
}

export const FIELD = 320;
