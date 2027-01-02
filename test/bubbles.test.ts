/** What birds say must never be on top of something the player needs to see. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LINE_HEIGHT, wrapText } from '../src/game/art/font.ts';
import { buildLevel } from '../src/game/level/index.ts';
import { findSpot, sizeOf } from '../src/game/talk.ts';
import type { Patch } from '../src/game/talk.ts';
import { quiet, run, still } from '../tools/shot.ts';

type Area = Omit<Patch, 'matters'>;
const overlap = (a: Area, b: Area): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

test('a bubble goes above the speaker, and moves over when there is something there', () => {
  const view = { x: 0, y: 0, w: 256, h: 240 };
  const beak = { x: 150, y: 150 };
  const plain = findSpot('Hello there.', 128, beak, view, []);
  assert.ok(plain.y + LINE_HEIGHT < beak.y && plain.x < beak.x);
  const ledge = { x: 110, y: 115, w: 80, h: 20, matters: 1 };
  const spot = findSpot('Hello there.', 128, beak, view, [ledge]);
  assert.ok(!overlap(ledge, { ...spot, ...sizeOf(wrapText('Hello there.', spot.room)) }));
});

// The owner can move birds and ledges, and give a bird more to say, so this looks at the real climbs.
for (const [w, h] of [[256, 240], [256, 455]] as const) {
  test(`nothing a bird says covers a ledge, a danger, a sign or the player (${w} x ${h})`, () => {
    const level = buildLevel();
    for (const b of level.birds) {
      const section = level.sections.findIndex((s) => b.y <= s.floor && b.y > s.top);
      let heard = 0;
      for (const p of level.plats) {
        if (p.look === 'edge' || p.path || Math.abs(p.y - b.y) >= 34) continue;
        for (const x of p.look === 'floor' ? [b.x - 50, b.x + 30] : [p.x + p.w / 2]) {
          if (Math.abs(x - b.x) >= 64) continue;
          const g = quiet();
          g.resize(w, h);
          g.startAt(section, x, p.y - 1);
          for (let i = 0; i < 400 && !g.cast.barks.length; i++) g.update(still);
          const [bark] = g.cast.barks;
          if (!bark) continue;
          heard++;
          const { spot, text } = bark;
          const size = sizeOf(wrapText(text, spot.room));
          const view = g.ahead;
          assert.ok(spot.x >= view.x && spot.x + size.w <= view.x + w && spot.y >= view.y && spot.y + size.h <= view.y + h, `"${text}" is partly off the screen`);
          for (const q of g.inTheWay(view)) {
            // A sliver is allowed, so that a small change in the level editor does not fail this.
            const box = { x: spot.x + 6, y: spot.y + 6, w: size.w - 12, h: size.h - 12 };
            assert.ok(!overlap(q, box), `"${text}" covers something at ${Math.round(q.x)}, ${Math.round(level.sections[section]!.floor - q.y)} up`);
          }
        }
      }
      assert.ok(heard, `nobody heard "${b.line}"`);
    }
  });
}

test('a long fall is not commented on', () => {
  const g = quiet();
  g.startAt(0, 60, -900);
  run(g, 6);
  assert.ok(g.save.falls > 0);
  assert.equal(g.cast.barks.length, 0);
});
