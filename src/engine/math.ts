export const TAU = Math.PI * 2;

export const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const mod = (a: number, n: number): number => ((a % n) + n) % n;

/** Move `v` toward `target` by at most `step`, never overshooting. */
export const approach = (v: number, target: number, step: number): number =>
  v < target ? Math.min(v + step, target) : Math.max(v - step, target);

export const smoothstep = (t: number): number => {
  const k = clamp(t, 0, 1);
  return k * k * (3 - 2 * k);
};
export const easeOut = (t: number): number => 1 - (1 - clamp(t, 0, 1)) ** 3;
export const easeIn = (t: number): number => clamp(t, 0, 1) ** 3;
export const easeOutBack = (t: number): number => {
  const k = clamp(t, 0, 1) - 1;
  return 1 + 2.70158 * k ** 3 + 1.70158 * k ** 2;
};

export interface Spring {
  pos: number;
  vel: number;
}

/** Critically damped follow: reaches the target quickly, never rings. Used by the camera. */
export function smoothDamp(s: Spring, target: number, time: number, dt: number): void {
  const w = 2 / Math.max(time, 1e-4);
  const x = w * dt;
  const decay = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
  const change = s.pos - target;
  const temp = (s.vel + w * change) * dt;
  s.vel = (s.vel - w * temp) * decay;
  s.pos = target + (change + temp) * decay;
}

/** Under-damped spring: overshoots and wobbles. Used by squash-and-stretch. */
export function wobble(s: Spring, target: number, stiffness: number, damping: number, dt: number): void {
  s.vel += ((target - s.pos) * stiffness - s.vel * damping) * dt;
  s.pos += s.vel * dt;
}

/** Small seeded generator so the scenery is identical on every load. */
export class Rng {
  private s: number;
  constructor(seed: number) {
    this.s = seed >>> 0;
  }
  next(): number {
    this.s = (this.s + 0x6d2b79f5) >>> 0;
    let t = this.s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(lo: number, hi: number): number {
    return lo + (hi - lo) * this.next();
  }
  int(lo: number, hi: number): number {
    return Math.floor(this.range(lo, hi + 1));
  }
  chance(p: number): boolean {
    return this.next() < p;
  }
  pick<T>(list: readonly T[]): T {
    return list[Math.floor(this.next() * list.length)]!;
  }
}
