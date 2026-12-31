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
  /** `square` shrinks away, `leaf` and `feather` flutter, `streak` is laid along its motion. */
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
}
