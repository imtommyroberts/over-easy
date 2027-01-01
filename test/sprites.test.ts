/** The sprite list, and the editor's way of rewriting it. */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { sprite } from '../src/engine/sprite.ts';
import { CLEAR, Surface } from '../src/engine/surface.ts';
import { readSprites, replaceSprite, written } from '../src/editor/format.ts';
import { inUse, reel, showing, thingOf } from '../src/editor/motion.ts';
import { art, box, column, fill, heightened, LEDGES, ledge, lengthened, repaint, SPANS, stand } from '../src/game/art/art.ts';
import type { LedgeId, SpanId, SpriteId } from '../src/game/art/art.ts';
import { SPRITES } from '../src/game/art/sprites.ts';
import { newThing } from '../src/game/level/things.ts';
import { buildLevel } from '../src/game/level/index.ts';
import { paintSection } from '../src/game/paint/scenery.ts';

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
  const id = 'Birds/Owl/Idle 1';
  const changed = replaceSprite(text, id, '.y.\n###\n');
  const before = readSprites(text);
  const after = readSprites(changed);
  assert.equal(after.find((e) => e.id === id)!.art, '.y.\n###\n');
  assert.deepEqual(after.filter((e) => e.id !== id), before.filter((e) => e.id !== id));
  assert.throws(() => replaceSprite(text, id, '`; alert(1); `\n'));
  assert.throws(() => replaceSprite(text, 'Birds/Owl/Missing', '#\n'));
});

/**
 * Everything on the screen has to be a sprite, so that it can be redrawn in the editor. Only `game/art/` puts
 * pixels down. Everything else says which sprite goes where, with the functions in `art.ts`.
 */
test('all the art comes from the sprite list, where the editor can find it', () => {
  const files = readdirSync(join(src, 'game'), { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.ts') && f.split(/[\\/]/)[0] !== 'art');
  assert.ok(files.length > 20);
  for (const f of files) {
    const code = readFileSync(join(src, 'game', f), 'utf8');
    const why = `${f} draws something by hand: make it a sprite in src/game/art/sprites.ts`;
    assert.doesNotMatch(code, /\.(?:rect|line|disc|ellipse|poly|frame|slab|fillRect)\(/, why);
    assert.doesNotMatch(code, /engine\/sprite\.ts/, why);
    // A pixel may be copied from a sprite (always called `c`), but not given a colour of its own.
    for (const [call] of code.matchAll(/\b(?:s|t|a|world|front|near|far|hud)\.set\(.*\);/g)) assert.match(call, /, c\);$/, why);
    // The one exception is the empty sky that the far layer starts as.
    if (f.startsWith('paint')) assert.doesNotMatch(code.replace("import { SKY }", ''), /import \{[^}]*\} from '[./]*engine\/palette\.ts/, why);
  }
});

test('every sprite is used by the game', () => {
  const code = readdirSync(join(src, 'game'), { recursive: true, encoding: 'utf8' })
    .filter((f) => f.endsWith('.ts') && !f.endsWith('sprites.ts')).map((f) => readFileSync(join(src, 'game', f), 'utf8')).join('\n')
    // The tables that say how sprites stretch and repeat do not draw anything.
    .replace(/export const (?:LEDGES|SPANS|REPEATS|BOXES) = \{[\s\S]*?\n\}/g, '');
  for (const id of Object.keys(SPRITES)) {
    // Either the whole name, or its beginning with the rest filled in.
    const parts = [id, id.replace(/ \d$/, ' ${'), id.replace(/[^/]+$/, '${'), id.replace(/(wing ).+$/, '$1${')];
    assert.ok(parts.some((p) => code.includes(p)), `Nothing draws ${id}`);
  }
});

test('a new decoration in the level editor starts with a sprite that exists', () => {
  assert.ok(String(newThing('decor').s.art) in SPRITES);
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

test('the player is the same size of picture in every pose, standing where its feet are', () => {
  const poses = (Object.keys(SPRITES) as SpriteId[]).filter((id) => id.startsWith('The bird/'));
  assert.ok(poses.length > 15);
  for (const id of poses) {
    const a = art(id);
    assert.deepEqual([a.w, a.h], [32, 32], id);
    const foot = Array.from({ length: a.w }, (_, x) => a.get(x, a.h - 1)).filter((c) => c !== CLEAR).length;
    // Except in the middle of a somersault.
    assert.ok(foot > 0 || id.includes('/Tumbling/'), `${id} does not reach the ground`);
  }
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
      const s = new Surface(260, 100);
      ledge(s, id, 60, 50, base + by);
      assert.ok(below > 0 && below <= a.h, id);
      // Something to stand on at both ends and in the middle, bar the gaps that crumbling things have.
      for (const x of [62, 60 + Math.floor((base + by) / 2), 60 + base + by - 4]) {
        assert.ok([0, 1, 2].some((d) => [50, 51, 52].some((y) => s.get(x + d - 1, y) !== CLEAR)), `${id} at ${x}`);
      }
    }
  }
});

test('things that stretch, repeat or fill a box cover the space they are given', () => {
  for (const [id, [base]] of Object.entries(SPANS) as [SpanId, readonly [number, number]][]) assert.equal(lengthened(art(id), 9).w - art(id).w, 9, `${id} ${base}`);
  assert.equal(heightened(art('The town/Crate/Large'), 9).h, art('The town/Crate/Large').h + 9);
  const solid = (draw: (s: Surface) => void): number => {
    const s = new Surface(100, 100);
    draw(s);
    return [...s.data].filter((c) => c !== CLEAR).length;
  };
  assert.equal(solid((s) => fill(s, 'The town/Wall/Plain', 10, 10, 37, 41)), 37 * 41);
  assert.equal(solid((s) => column(s, 'The town/Lamp/Post', 50, 11, 60)), 2 * 49);
  // A box keeps its corners, so it is always short of the same few pixels.
  const missing = (w: number, h: number): number => w * h - solid((s) => box(s, 'Interface/Box/Light', 5, 5, w, h));
  assert.equal(missing(60, 40), missing(16, 16));
});

test('one section can be painted by itself, and pieces may be missing', () => {
  const level = buildLevel();
  level.sections.forEach((sec, i) => {
    const place = (): Surface => new Surface(640, sec.floor - sec.top + 200).at(160, -sec.top + 100);
    const [world, front, bare] = [place(), place(), place()];
    paintSection(level, i, world, front);
    paintSection(level, i, bare, place(), false);
    const used = (s: Surface): number => s.data.reduce((n, c) => n + (c === CLEAR ? 0 : 1), 0);
    assert.ok(used(bare) > 1000 && used(bare) < used(world));
    paintSection({ ...level, plats: [] }, i, place(), place());
    for (const p of level.plats) if (p.section === i) paintSection({ ...level, plats: [p] }, i, bare, bare, false);
  });
});

test('the editor can show every sprite moving, whatever its poses are called', () => {
  const ids = Object.keys(SPRITES);
  for (const thing of new Set(ids.map(thingOf))) {
    const poses = ids.filter((id) => thingOf(id) === thing);
    for (const film of [reel(poses), ...poses.map((id) => inUse(id, poses))]) {
      assert.ok(film.length && film.every((f) => f.secs > 0 && f.art.data.some((c) => c !== CLEAR)), thing);
      assert.equal(new Set(film.map((f) => `${f.art.w} ${f.art.h}`)).size, 1, `${thing} changes size as it plays`);
      const whole = film.reduce((n, f) => n + f.secs, 0);
      assert.equal(showing(film, whole * 3 + 0.001), 0);
    }
  }
  // Frames with one name are a loop, and a sprite nobody has heard of still plays.
  const made = ['Birds/Dodo/Idle 1', 'Birds/Dodo/Idle 2', 'The moon/Crab/Waving 1', 'The moon/Crab/Waving 2'];
  made.forEach((id, i) => repaint(id as SpriteId, sprite(i % 2 ? '##' : '#.\n##')));
  assert.equal(new Set(reel(made.slice(0, 2)).map((f) => f.art.data.join())).size, 2);
  assert.equal(new Set(reel(made.slice(2)).map((f) => f.art.data.join())).size, 2);
});
