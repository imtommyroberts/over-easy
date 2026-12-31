export type PlatKind = 'still' | 'crumble' | 'bounce' | 'rope' | 'mover';

/** Where a moving platform is, as a pure function of time. */
export type Path =
  /** Gentle back-and-forth about the platform's own position. */
  | { kind: 'sway'; ax: number; ay: number; period: number; phase: number }
  /** Flies one way and wraps round between x0 and x1, gaining `climb` over the crossing. */
  | { kind: 'loop'; x0: number; x1: number; speed: number; bob: number; climb: number }
  /** Rises by `rise`, waits, comes back, waits. */
  | { kind: 'lift'; rise: number; period: number; phase: number };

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
  /** How far a `rope` hangs in the middle. */
  sag: number;
  path: Path | null;
  /** Reaching this platform completes section `goal`. */
  goal: number;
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

export interface Section {
  name: string;
  /** Floor and finish heights, y down (so `top` is smaller). */
  floor: number;
  top: number;
  spawnX: number;
}

export interface Level {
  plats: Plat[];
  winds: Wind[];
  sections: Section[];
}

export const FIELD = 320;
