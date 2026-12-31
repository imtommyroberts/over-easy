/** The sprite list, and the editor's way of rewriting it. */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { sprite } from '../src/engine/sprite.ts';
import { CLEAR, Surface } from '../src/engine/surface.ts';
import { readSprites, replaceSprite, written } from '../src/editor/format.ts';
import { art, LEDGES, ledge, lengthened, repaint, stand } from '../src/game/art/art.ts';
import type { LedgeId, SpriteId } from '../src/game/art/art.ts';
import { drawEgg, restPose } from '../src/game/art/egg.ts';
import { SPRITES } from '../src/game/art/sprites.ts';

const src = join(import.meta.dirname, '../src');
const text = readFileSync(join(src, 'game/art/sprites.ts'), 'utf8');

test('the editor can read every sprite, and writes back what it read', () => {
  const entries = readSprites(text);
  assert.deepEqual(entries.map((e) => e.id), Object.keys(SPRITES));
  for (const { id, art: rows } of entries) {
    assert.equal(id.split('/').length, 3, `${id} should be Category/Name/Pose`);
    assert.equal(written(sprite(rows)), rows, id);
    assert.equal(replaceSprite(text, id, rows), text);
  }
});

test('changing one sprite leaves the rest of the file alone', () => {
  const id = 'Birds/Owl/Idle';
  const changed = replaceSprite(text, id, '.y.\n###\n');
  const before = readSprites(text);
  const after = readSprites(changed);
  assert.equal(after.find((e) => e.id === id)!.art, '.y.\n###\n');
  assert.deepEqual(after.filter((e) => e.id !== id), before.filter((e) => e.id !== id));
  assert.throws(() => replaceSprite(text, id, '`; alert(1); `\n'));
  assert.throws(() => replaceSprite(text, 'Birds/Owl/Missing', '#\n'));
});

test('sprites are kept in the list, where the editor can find them', () => {
  for (const f of readdirSync(join(src, 'game'), { recursive: true, encoding: 'utf8' })) {
    if (!f.endsWith('.ts') || f.endsWith('art.ts') || f.endsWith('sprites.ts')) continue;
    assert.doesNotMatch(readFileSync(join(src, 'game', f), 'utf8'), /engine\/sprite\.ts';[\s\S]*sprite\(`/, `${f} draws its own sprite: put it in sprites.ts`);
  }
});

test('a roomier sprite stays where it was', () => {
  const id: SpriteId = 'The town/Crate/Small';
  const old = art(id);
  const draw = (): Uint8Array => {
    const s = new Surface(60, 60);
    stand(s, id, 30, 50);
    return s.data;
  };
  const was = draw();
  const big = new Surface(old.w + 4, old.h + 3);
  big.blit(old, 2, 3);
  repaint(id, big);
  assert.deepEqual(draw(), was);
  repaint(id, old);
});

test('the egg at rest is the shell exactly as drawn', () => {
  const egg = drawEgg({ ...restPose(), eyes: 'none', legs: 'none' });
  const shell = art('The egg/Egg/Shell');
  const seen = [...egg.data].filter((c) => c !== CLEAR).length;
  assert.equal(seen, [...shell.data].filter((c) => c !== CLEAR).length);
});

test('ledges keep their ends and their surface at any width', () => {
  for (const [id, [base, below]] of Object.entries(LEDGES) as [LedgeId, readonly [number, number]][]) {
    const a = art(id);
    const column = (s: Surface, x: number): number[] => Array.from({ length: s.h }, (_, y) => s.get(x, y));
    for (const by of [-12, -5, 0, 5, 14]) {
      const b = lengthened(a, by);
      assert.equal(b.w, a.w + by, id);
      assert.deepEqual(column(b, 0), column(a, 0));
      assert.deepEqual(column(b, b.w - 1), column(a, a.w - 1));
      const s = new Surface(200, 100);
      ledge(s, id, 60, 50, base + by);
      assert.ok(below > 0 && below <= a.h, id);
      // Something to stand on at both ends and in the middle, bar the gaps that crumbling things have.
      for (const x of [62, 60 + Math.floor((base + by) / 2), 60 + base + by - 4]) {
        assert.ok([0, 1, 2].some((d) => [50, 51, 52].some((y) => s.get(x + d - 1, y) !== CLEAR)), `${id} at ${x}`);
      }
    }
  }
});
