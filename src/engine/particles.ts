import type { Surface } from './surface.ts';

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  drag: number;
  life: number;
  age: number;
  size: number;
  colour: number;
  /** `square` shrinks away, `leaf` and `feather` flutter, `streak` is drawn along its motion. */
  kind: 'square' | 'leaf' | 'feather' | 'streak' | 'ring';
  front: boolean;
  seed: number;
}

const BASE: Particle = {
  x: 0, y: 0, vx: 0, vy: 0, gravity: 0, drag: 0, life: 0.4, age: 0, size: 2, colour: 4, kind: 'square', front: false, seed: 0,
};

export class Particles {
  list: Particle[] = [];

  add(p: Partial<Particle>): void {
    if (this.list.length < 500) this.list.push({ ...BASE, seed: Math.random() * 6.28, ...p });
  }

  update(dt: number): void {
    let n = 0;
    for (const p of this.list) {
      p.age += dt;
      if (p.age >= p.life) continue;
      p.vy += p.gravity * dt;
      const k = Math.exp(-p.drag * dt);
      p.vx *= k;
      p.vy *= k;
      const flutter = p.kind === 'leaf' || p.kind === 'feather' ? Math.sin(p.age * 5 + p.seed) * 16 : 0;
      p.x += (p.vx + flutter) * dt;
      p.y += p.vy * dt;
      this.list[n++] = p;
    }
    this.list.length = n;
  }

  draw(s: Surface, front: boolean): void {
    for (const p of this.list) {
      if (p.front !== front) continue;
      const u = p.age / p.life;
      if (p.kind === 'square') {
        const d = Math.max(1, Math.round(p.size * (1 - u)));
        s.rect(p.x - d / 2, p.y - d / 2, d, d, p.colour);
      } else if (p.kind === 'leaf') {
        const o = Math.sin(p.age * 5 + p.seed) > 0 ? 1 : -1;
        s.set(p.x, p.y, p.colour);
        s.set(p.x + o, p.y + 1, p.colour);
        s.set(p.x + o, p.y, p.colour);
      } else if (p.kind === 'feather') {
        const o = Math.sin(p.age * 5 + p.seed);
        s.line(p.x - 2, p.y + o * 1.6, p.x + 2, p.y - o * 1.6, p.colour);
        s.set(p.x, p.y + 1, p.colour);
      } else if (p.kind === 'streak') {
        const k = 0.05 * p.size;
        s.line(p.x, p.y, p.x - p.vx * k, p.y - p.vy * k, p.colour);
      } else {
        const r = p.size * (1 - (1 - u) ** 2);
        const n = Math.ceil(r * 5);
        for (let i = 0; i < n; i++) if ((i & 3) / 4 >= u - 0.3) s.set(p.x + Math.cos((i / n) * 6.283) * r, p.y + Math.sin((i / n) * 6.283) * r * 0.45, p.colour);
      }
    }
  }
}
