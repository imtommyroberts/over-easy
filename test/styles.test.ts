/** The 8-bit game, and the pages with the first climb in 16-bit and by itself: whether they keep to what the old machines could show. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, test } from 'node:test';
import { colourize } from '../src/engine/frame.ts';
import { CLEAR, Surface } from '../src/engine/surface.ts';
import { LETTERS } from '../src/engine/palette.ts';
import { sprite } from '../src/engine/sprite.ts';
import { readSprites } from '../src/editor/format.ts';
import { PALETTES_8, SETS_8, STYLE_8 } from '../src/game/art/eight.ts';
import { PALETTE_16, SETS_16, STYLE_16 } from '../src/game/art/sixteen.ts';
import { layerOf } from '../src/game/art/layers.ts';
import { SPRITES } from '../src/game/art/sprites.ts';
import { broken, STYLE_32, wear } from '../src/game/art/style.ts';
import { emptySave, Game } from '../src/game/game.ts';
import { buildLevel, firstClimb } from '../src/game/level/index.ts';
import { Props } from '../src/game/paint/props.ts';
import { beatAt } from '../src/game/sim.ts';
import { CRUMBLE } from '../src/game/tuning.ts';
import { press, run, still } from '../tools/shot.ts';

afterEach(() => wear({}));
const game = (): Game => new Game({ play() {}, chirp() {}, tune() {}, wind() {}, load: () => emptySave(), save() {} });

test('the editor can read and write their sprites, and they are all sprites of the real game', () => {
  for (const { bits, sprites } of [STYLE_8, STYLE_16]) {
    const entries = readSprites(readFileSync(join(import.meta.dirname, `../src/game/art/sprites${bits}.ts`), 'utf8'));
    assert.deepEqual(entries.map((e) => e.id), Object.keys(sprites));
    for (const e of entries) assert.ok(e.id in SPRITES && sprite(e.art).w > 0, e.id);
  }
});

test('their colours are ones the machines had, in as many sets as there was room for', () => {
  assert.ok(Object.values(SETS_8).every((s) => s.length <= 3) && Object.keys(SETS_8).length <= 8);
  assert.ok(Object.values(SETS_16).every((s) => s.length <= 15) && Object.keys(SETS_16).length <= 4);
  for (const c of Object.values(SETS_16).join('')) {
    const v = PALETTE_16[LETTERS[c]!]!;
    for (const part of [v & 255, (v >> 8) & 255, (v >> 16) & 255]) assert.ok(Math.abs((part * 7) / 255 - Math.round((part * 7) / 255)) < 0.02, c);
  }
});

test('everything in the game is drawn in 8-bit, apart from what only the 32-bit woods use', () => {
  const unused = Object.keys(SPRITES).filter((id) => !(id in STYLE_8.sprites) && !id.startsWith('Lettering/Small letters/'));
  // There is no foreground.
  assert.deepEqual(unused.filter((id) => layerOf(id) !== 'foreground'), []);
});

test('a square that mixes sets is found', () => {
  assert.equal(broken(sprite('oaoa\n####'), STYLE_8).length, 0);
  assert.deepEqual(broken(sprite('........oaoa7\n'), STYLE_8), [{ x: 8, y: 0 }]);
  assert.equal(broken(sprite('o9\n'), STYLE_16).length, 1);
});

for (const style of [{ ...STYLE_8, short: true }, STYLE_16, STYLE_32]) {
  test(`the first climb in ${style.bits}-bit goes from the title to the mayor and back`, () => {
    wear(style);
    const view = style.view ?? { w: 384, h: 240 };
    const g = game();
    g.resize(view.w, view.h);
    const colours = new Set<number>();
    const look = (at = g): void => {
      const { layers, tint } = at.draw(1);
      for (const l of layers) {
        const out = new Uint32Array(l.s.w * l.s.h);
        colourize(l, tint, out);
        for (const c of out) if (c) colours.add(c);
      }
    };
    run(g, 1);
    look();
    g.update(press);
    for (let i = 0; i < 120 * 60 && g.mode !== 'play'; i++) g.update(i % 40 ? still : press);
    assert.equal(g.mode, 'play');
    look();
    const [sec] = g.level.sections;
    const e = g.sim.egg;
    g.update(press);
    run(g, 0.3);
    Object.assign(e, { x: 170, y: sec!.top - 20, vx: 0, vy: 0, ground: -1, peak: sec!.top - 20, lastGround: sec!.top - 20 });
    run(g, 0.5);
    for (let i = 0; i < 120 * 60 && (g.mode as string) !== 'done'; i++) g.update(i % 40 ? still : press);
    assert.equal(g.mode, 'done');
    look();
    // Here and there on the way up.
    const way = game();
    way.resize(view.w, view.h);
    for (const up of [400, 900, 1400, 1900]) {
      way.startAt(0, 160, sec!.floor - up);
      look(way);
    }
    // The backdrop, and every set that fits.
    if (style.bits < 32) assert.ok(colours.size <= (style.bits === 8 ? 25 : 64 + 8), `${colours.size} colours`);
    run(g, 1);
    g.update(press);
    assert.equal(g.mode, 'title');
  });
}

test('no part of the whole game has more than 25 colours on the screen', () => {
  const g = game();
  g.resize(256, 240);
  for (let section = 0; section < 3; section++) for (const up of [0, 400, 900, 1400, 1900]) {
    g.startAt(section, 160, g.level.sections[section]!.floor - up);
    const { layers, tint } = g.draw(1);
    const colours = new Set<number>();
    for (const l of layers) {
      const out = new Uint32Array(l.s.w * l.s.h);
      colourize(l, tint, out);
      for (const c of out) if (c) colours.add(c);
    }
    assert.ok(colours.size > 4 && colours.size <= 25, `${colours.size} colours in climb ${section + 1}`);
  }
});

test('the first climb by itself is the same climb', () => {
  const [a, b] = [buildLevel(), firstClimb()];
  const only = (l: typeof a): unknown => ({ plats: l.plats.filter((p) => p.section === 0), hazards: l.hazards.filter((h) => h.section === 0), at: l.sections });
  assert.deepEqual(only(b), only(a));
  assert.equal(PALETTES_8.length, 3);
});

test('a ledge that has gone leaves a dashed line all the way across the place it will come back to', () => {
  const g = game();
  const props = new Props(g.sim);
  const seen = new Set<string>();
  for (const p of g.level.plats) {
    if (p.kind !== 'crumble' && p.kind !== 'timed') continue;
    seen.add(p.kind);
    if (p.kind === 'crumble') {
      g.sim.gone[p.id] = 1;
      // Long before it starts to come back.
      g.sim.wear[p.id] = CRUMBLE.gone;
    } else for (let i = 0; i < 2400 && !(beatAt(p.beat!, g.sim.t) >= p.beat!.on && beatAt(p.beat!, g.sim.t) < p.beat!.on + 0.1); i++) g.sim.step(still);
    const s = new Surface(p.w, 24).at(-p.x, 8 - p.y);
    props.draw(s, p, 0);
    const across = (x: number): boolean => Array.from({ length: s.h }, (_, y) => s.data[y * s.w + x]!).some((c) => c !== CLEAR);
    for (let x = 0; x < p.w; x++) assert.ok(across(x), `${p.look} at ${p.x}, ${p.y}`);
  }
  assert.equal(seen.size, 2);
});
