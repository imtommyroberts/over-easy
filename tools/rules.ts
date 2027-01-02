/** Says which of the 8-bit and 16-bit sprites mix colours the old machines could not have shown together. */
import { sprite } from '../src/engine/sprite.ts';
import { STYLE_8 } from '../src/game/art/eight.ts';
import { STYLE_16 } from '../src/game/art/sixteen.ts';
import { broken } from '../src/game/art/style.ts';

for (const style of [STYLE_8, STYLE_16]) {
  let n = 0;
  for (const [id, art] of Object.entries(style.sprites)) {
    const at = broken(sprite(art), style);
    if (!at.length) continue;
    n++;
    console.log(`${style.bits}-bit  ${id}: ${at.map((p) => `${p.x},${p.y}`).join(' ')}`);
  }
  console.log(`${style.bits}-bit: ${Object.keys(style.sprites).length} sprites, ${n} of them mixed`);
}
