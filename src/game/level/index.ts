import { Builder } from './builder.ts';
import { thinAir } from './thinair.ts';
import { town } from './town.ts';
import type { Level } from './types.ts';
import { understory } from './understory.ts';

export function buildLevel(): Level {
  const b = new Builder();
  understory(b);
  town(b);
  thinAir(b);
  return b.done();
}
