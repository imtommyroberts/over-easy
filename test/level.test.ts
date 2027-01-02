/** The climbs as they are now, however they were arranged, and the level editor's way of rewriting them. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { climbIn, courseIn, replaceClimb, replaceCourse } from '../src/editor/layoutfile.ts';
import { tryClimb } from '../src/editor/robot.ts';
import { CLEAR, Surface } from '../src/engine/surface.ts';
import { HATS } from '../src/game/art/birds.ts';
import { layerOf, LAYERS } from '../src/game/art/layers.ts';
import { SPRITES } from '../src/game/art/sprites.ts';
import { buildLevel, CLIMBS, readLayout } from '../src/game/level/index.ts';
import { COURSE, LAYOUT } from '../src/game/level/layout.ts';
import { isThing, KINDS, layerOfThing, newThing, readClimb, writeClimb, writeThing } from '../src/game/level/things.ts';
import { FIELD } from '../src/game/level/types.ts';
import { drawForeground, paintDecor } from '../src/game/paint/decor.ts';
import { paintSection } from '../src/game/paint/scenery.ts';
import { trunkAt } from '../src/game/paint/tree.ts';
import { Sim } from '../src/game/sim.ts';

const file = readFileSync(join(import.meta.dirname, '../src/game/level/layout.ts'), 'utf8');

test('the editor can read every climb, and writes back what it read', () => {
  assert.equal(courseIn(file), COURSE);
  assert.equal(replaceCourse(file, COURSE), file);
  CLIMBS.forEach((c, i) => {
    const text = climbIn(file, c.key);
    assert.equal(text, LAYOUT[c.key], c.key);
    assert.equal(writeClimb(readClimb(text!, i)), text, `${c.key} is not written the way the editor writes it`);
    assert.equal(replaceClimb(file, c.key, text!), file);
  });
});

test('changing one climb leaves the rest of the file alone', () => {
  const changed = replaceCourse(replaceClimb(file, 'town', '\n# Nothing here.\n'), 99);
  assert.equal(courseIn(changed), 99);
  assert.equal(climbIn(changed, 'town'), '\n# Nothing here.\n');
  for (const key of ['woods', 'sky']) assert.equal(climbIn(changed, key), climbIn(file, key));
  for (const bad of ['`; alert(1); `', '${alert(1)}', '\\']) assert.throws(() => replaceClimb(file, 'town', bad));
  assert.throws(() => replaceClimb(file, 'cellar', ''));
});

test('a line that makes no sense is refused, and says why', () => {
  const line = writeThing(newThing('branch'));
  assert.equal(readClimb(line, 0).length, 1);
  for (const [bad, why] of [
    ['dragon x=1 h=2', /no such thing/], [writeThing(newThing('cloud')), /no such thing/], [line.replace('x=', 'q='), /no q/],
    [line.replace(/w=\d+/, 'w=9999'), /w should be/], [line.replace(/w=\d+/, ''), /w is missing/], [line.replace(/w=\d+/, 'w=wide'), /w should be/],
    [line.replace('side=l', 'side=up'), /cannot be up/], [`${line} and more`, /cannot make sense/],
  ] as const) assert.throws(() => readClimb(bad, 0), why, bad);
});

for (const [i, climb] of CLIMBS.entries()) {
  test(`every kind of thing can be added to ${climb.name}, alone or with the rest`, () => {
    const kinds = [...KINDS.values()].filter((k) => k.climb < 0 || k.climb === i);
    assert.ok(kinds.length > 8);
    for (const { look, box } of kinds) for (const h of [80, climb.height - 100]) {
      const t = newThing(look);
      t.n.h = h;
      if (look === 'acorn' || look === 'feathers') t.n.h = Math.max(h, t.n.drop!);
      assert.deepEqual(readClimb(writeThing(t), i), [t]);
      assert.ok(box(t).w > 0 && box(t).tall > 0, look);
      for (const others of [[], readClimb(LAYOUT[climb.key], i)]) {
        if (others.length && h > 80) continue;
        const level = buildLevel(CLIMBS.map((_, k) => (k === i ? [...others, t] : [])));
        paintSection(level, i, new Surface(8, 8), new Surface(8, 8));
        const sim = new Sim(level);
        for (let k = 0; k < 60; k++) sim.step({ x: 1, jump: k > 30, pressed: k === 31 });
      }
    }
  });
}

test('the pictures and hats the climbs ask for exist', () => {
  const level = buildLevel();
  for (const d of level.decor) assert.ok(d.art in SPRITES, `There is no sprite called ${d.art}`);
  for (const b of level.birds) assert.ok(b.hat === 'none' || b.hat in HATS, b.hat);
  for (const [i, lines] of readLayout(LAYOUT).entries()) for (const t of lines.filter(isThing)) assert.ok(t.n.h! < CLIMBS[i]!.height, `${writeThing(t)} is above the finish`);
});

// The same robot, asked in the same way, as the "Can it be climbed?" button.
for (const [i, climb] of CLIMBS.entries()) {
  test(`${climb.name} can still be climbed`, async () => {
    const v = await tryClimb(buildLevel(), i, new AbortController().signal);
    assert.notEqual(v!.kind, 'stuck', `The robot got to height ${v!.kind === 'stuck' ? Math.round(v!.height) : ''} and found no way on.`);
  });
}

test('a gap nobody could cross is noticed', async () => {
  const climbs = readLayout(LAYOUT);
  climbs[0] = climbs[0]!.filter((l) => !isThing(l) || l.n.h! < 900 || l.n.h! > 1100);
  const v = await tryClimb(buildLevel(climbs), 0, new AbortController().signal);
  assert.equal(v!.kind, 'stuck');
});

test('a decoration is drawn in its own layer and no other', () => {
  const layers = ['backdrop', 'midground', 'back', 'front', 'foreground'] as const;
  for (const layer of layers) {
    const t = newThing('decor');
    Object.assign(t.s, { layer, art: 'The town/Crate/Wooden' });
    t.n.h = 100;
    assert.equal(layerOfThing(t), layer === 'back' || layer === 'front' ? 'gameplay' : layer);
    const level = buildLevel([[t], [], []]);
    const down = ({ x, y }: { x: number; y: number }): { x: number; y: number } => ({ x, y: y + 200 });
    const drawn = (draw: (s: Surface) => void): boolean => {
      const s = new Surface(400, 240);
      draw(s);
      return s.data.some((c) => c !== CLEAR);
    };
    for (const other of layers) {
      const got = drawn((s) => (other === 'foreground' ? void drawForeground(s, level, down, 0, true, null) : paintDecor(level, 0, other, s, down)));
      assert.equal(got, other === layer, `${layer} on ${other}`);
    }
  }
});

test('only gameplay decorations ride on ledges', () => {
  const { foot } = KINDS.get('decor')!;
  const t = newThing('decor');
  t.n.h = 50;
  assert.equal(foot!(t), 50);
  t.s.layer = 'foreground';
  assert.equal(foot!(t), -Infinity);
});

test('every sprite is filed under a layer, or is not part of the picture', () => {
  for (const id of Object.keys(SPRITES)) assert.ok(/^(Interface|Lettering)\//.test(id) ? layerOf(id) === null : LAYERS.some((l) => l.key === layerOf(id)), id);
});

test('a climb being rearranged from before some pieces went still opens', () => {
  const lines = readClimb('bell x=148 h=2264 w=38 rise=170\nhouse x=40 h=804 w=46 tall=82 seed=80 side=l\nwheel x=160 h=2140 w=24 count=4 period=9', 1);
  assert.deepEqual(lines.map((t) => isThing(t) && writeThing(t).replace(/ ax=.*/, '')), ['awning x=148 h=2264 w=38 rise=170', 'limb x=40 h=804 w=46 tall=82 side=l', 'nest x=160 h=2140 w=24']);
});

test('the same goes for what birds used to say, and for pieces the owner had removed', () => {
  const [bird, shelf, log, roof, gone] = readClimb('bird x=10 h=122 face=1 hat=cap say="Mind the pegs."\nshelf x=60 h=300 w=30\nlog x=60 h=10 w=24 tall=10\n', 0).concat(readClimb('roof x=60 h=300 w=40\ndecor x=40 h=10 art="The tree/Signpost/Pointing up" layer=back face=1', 1));
  assert.equal(isThing(bird!) && writeThing(bird), 'bird x=10 h=122 face=1 hat=cap');
  for (const [t, look] of [[shelf, 'peg'], [log, 'stump'], [roof, 'lamp']] as const) assert.equal(isThing(t!) && t.look, look);
  assert.ok(!gone);
});

test('one trunk goes from the forest floor to the nest, and is never off the screen', () => {
  const level = buildLevel();
  const nest = level.plats.find((p) => p.look === 'nest' && p.goal >= 0)!;
  let last = trunkAt(level, 0);
  for (let y = 0; y > nest.y; y--) {
    const t = trunkAt(level, y);
    assert.ok(Math.abs(t.x - last.x) < 1 && Math.abs(t.w - last.w) <= 2, `It jumps at ${y}`);
    assert.ok(t.x - t.w / 2 > 0 && t.x + t.w / 2 < FIELD);
    last = t;
  }
  assert.ok(Math.abs(last.x - nest.x - nest.w / 2) < 1, 'It does not reach the nest');
});

test('the nest is in the middle, on top of the trunk', () => {
  const nest = buildLevel().plats.find((p) => p.look === 'nest' && p.goal >= 0)!;
  assert.equal(nest.x + nest.w / 2, FIELD / 2);
});

test('a fall from the last jump to the nest is a long one', () => {
  const level = buildLevel();
  const last = level.plats.filter((p) => p.section === 2 && p.look === 'cloud').reduce((a, b) => (b.y < a.y ? b : a));
  const trunk = trunkAt(level, last.y).x;
  const [left, right] = [Math.min(trunk, last.x), Math.max(trunk, last.x + last.w)];
  const caught = level.plats.filter((p) => p !== last && p.y > last.y && p.y < last.y + 600 && p.x + p.w > left && p.x < right
    // The leaves that blow across are only there for a moment.
    && p.path?.kind !== 'loop');
  assert.deepEqual(caught.map((p) => p.look), []);
});
