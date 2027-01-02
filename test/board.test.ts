/** The last scene, the names it will take, and the service that keeps the scores. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { beforeEach, test } from 'node:test';
import { checkName, NAME_LENGTH, tidyName } from '../leaderboard/names.ts';
import worker from '../leaderboard/worker.ts';
import type { Database, Env } from '../leaderboard/worker.ts';
import { BLACK } from '../src/engine/palette.ts';
import { Surface } from '../src/engine/surface.ts';
import { OnlineBoard } from '../src/game/board.ts';
import { COURSE } from '../src/game/level/layout.ts';
import type { Board, Climb, Standings } from '../src/game/board.ts';
import { danceStep } from '../src/game/dance.ts';
import { emptySave, Game } from '../src/game/game.ts';
import { press, run, still } from '../tools/shot.ts';

const ok = (name: string): boolean => 'name' in checkName(name);

// ------------------------------------------------------------------ names

test('ordinary names are welcome, including the ones filters usually trip over', () => {
  for (const n of ['Tommy', 'Jo', 'Bob 2', "D'Arcy", 'Cassie', 'Grape', 'Hancock', 'Dickens', 'Essex', 'Scunthorpe', 'Nigel', 'Blue Tit', 'Cockatoo', 'Bass Hit', 'Push It', 'Classic', 'Al']) assert.ok(ok(n), n);
});

test('rude names are refused, in the usual disguises', () => {
  for (const n of ['fuck', 'FUUUCK', 'f u c k', 'f.u.c.k', 'fuc k', 'fvck', 'sh1t', 'b1tch', 'xxfuckxx', 'a55', 'c0ck', 'Mr Dick', 'tits99', 'H1tler', 'nazi!']) assert.deepEqual(checkName(n), { problem: 'rude' }, n);
});

test('names keep to what can be drawn and fit', () => {
  assert.equal(tidyName('Zo\u00eb \u2603 <b>'), 'Zoe b');
  assert.equal(tidyName('x'.repeat(50)).length, NAME_LENGTH);
  assert.deepEqual(checkName(' ?! '), { problem: 'empty' });
  assert.deepEqual(checkName('  Wren  '), { name: 'Wren' });
});

// ------------------------------------------------------------------ the service, on a real SQLite

let env: Env;
let sql: DatabaseSync;
beforeEach(() => {
  sql = new DatabaseSync(':memory:');
  const DB: Database = {
    prepare(text) {
      let bound: (string | number | null)[] = [];
      const st = {
        bind: (...v: (string | number | null)[]) => ((bound = v), st),
        first: async <T>() => (sql.prepare(text).get(...bound) as T | undefined) ?? null,
        all: async <T>() => ({ results: sql.prepare(text).all(...bound) as T[] }),
        run: async () => sql.prepare(text).run(...bound),
      };
      return st;
    },
  };
  env = { DB, SITES: 'https://game.example' };
});
const id = (n: number): string => `00000000-0000-0000-0000-${String(n).padStart(12, '0')}`;
const post = (body: object | string, origin = 'https://game.example'): Promise<Response> =>
  worker.fetch(new Request('https://board.example/scores', { method: 'POST', headers: { origin }, body: typeof body === 'string' ? body : JSON.stringify(body) }), env);
const entry = (n: number, over: object = {}): object => ({ course: 1, player: id(n), name: `Bird ${n}`, ms: 300_000 + n * 1000, falls: 3, rides: 0, ...over });

test('climbs are ranked, and everybody hears where they came', async () => {
  for (let n = 12; n >= 1; n--) assert.equal((await post(entry(n))).status, 200);
  const res = await worker.fetch(new Request(`https://board.example/scores?course=1&player=${id(12)}`), env);
  const text = await res.text();
  const said = JSON.parse(text) as Standings;
  assert.equal(said.top.length, 10);
  assert.equal(said.top[0]!.name, 'Bird 1');
  assert.deepEqual([said.you!.rank, said.you!.name, said.you!.you], [12, 'Bird 12', true]);
  assert.doesNotMatch(text, /0000-0000/, 'player ids stay private');
});

test('sending the same entry again changes it, and never makes a second', async () => {
  await post(entry(1, { ms: 400_000 }));
  await post(entry(1, { ms: 350_000, falls: 1 }));
  const said = (await (await post(entry(1, { ms: 500_000, falls: 9, name: 'Wren' }))).json()) as { top: object[] };
  assert.deepEqual(said.top, [{ rank: 1, name: 'Wren', ms: 350_000, falls: 1, rides: 0, jumps: null, you: true }]);
});

const parts = [{ ms: 100_000, jumps: 90 }, { ms: 101_000, jumps: 110 }, { ms: 100_000, jumps: 100 }];

test('jumps are on the board, and the three climbs are kept but never sent out', async () => {
  const said = await (await post(entry(1, { jumps: 300, parts }))).text();
  const seen = await (await worker.fetch(new Request(`https://board.example/scores?course=1&player=${id(1)}`), env)).text();
  for (const text of [said, seen]) {
    const { top, you } = JSON.parse(text) as Standings;
    assert.equal(top[0]!.jumps, 300);
    for (const e of [top[0]!, you!]) assert.deepEqual(Object.keys(e).sort(), ['falls', 'jumps', 'ms', 'name', 'rank', 'rides', 'you']);
  }
  const kept = (): object => ({ ...sql.prepare('SELECT * FROM climbs').get() });
  const row = { course: 1, player: id(1), woods_ms: 100_000, woods_jumps: 90, town_ms: 101_000, town_jumps: 110, sky_ms: 100_000, sky_jumps: 100 };
  assert.deepEqual(kept(), row);
  // The same climb again, as when a reply is lost.
  await post(entry(1, { jumps: 300, parts }));
  assert.deepEqual(kept(), row);
});

test('the sum in the README for reading the three climbs works', async () => {
  await post(entry(1, { jumps: 300, parts }));
  const readme = readFileSync(new URL('../leaderboard/README.md', import.meta.url), 'utf8');
  const query = /```sql\n(SELECT s\.name[^]*?)```/.exec(readme)![1]!;
  assert.deepEqual({ ...sql.prepare(query).get() }, { name: 'Bird 1', seconds: 301, jumps: 300, woods_seconds: 100, woods_jumps: 90, town_seconds: 101, town_jumps: 110, sky_seconds: 100, sky_jumps: 100 });
});

test('a board from before jumps were counted keeps its entries', async () => {
  sql.exec(`CREATE TABLE scores (course INTEGER NOT NULL, player TEXT NOT NULL, name TEXT NOT NULL, ms INTEGER NOT NULL,
    falls INTEGER NOT NULL, rides INTEGER NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (course, player));
    INSERT INTO scores VALUES (1, '${id(9)}', 'Old', 290000, 1, 0, 5)`);
  const said = (await (await post(entry(1, { jumps: 300, rides: undefined }))).json()) as Standings;
  assert.deepEqual(said.top.map((e) => [e.name, e.jumps]), [['Old', null], ['Bird 1', 300]]);
});

test('a harder set of levels starts a fresh board', async () => {
  await post(entry(1));
  const said = (await (await post(entry(2, { course: 2 }))).json()) as Standings;
  assert.deepEqual(said.top.map((e) => e.name), ['Bird 2']);
});

test('the service does not take the browser at its word', async () => {
  const refused = async (body: object | string, status: number, error: string, origin?: string): Promise<void> => {
    const res = await post(body, origin);
    assert.deepEqual([res.status, ((await res.json()) as { error: string }).error], [status, error]);
  };
  await refused(entry(1, { name: 'sh1t' }), 422, 'rude');
  await refused(entry(1, { name: ' ' }), 422, 'empty');
  await refused(entry(1, { ms: 1000 }), 422, 'unlikely');
  await refused(entry(1, { rides: 5 }), 422, 'unlikely');
  await refused(entry(1, { ms: '300000' }), 422, 'unlikely');
  for (const jumps of [0, 1.5, '300', -1]) await refused(entry(1, { jumps }), 422, 'unlikely');
  for (const over of [{ jumps: 301 }, { parts: parts.slice(1) }, { parts: [null, 1, 2] }, { parts: 'all' }, { ms: 310_000 }, { jumps: undefined }]) await refused(entry(1, { jumps: 300, parts, ...over }), 422, 'unlikely');
  await refused(entry(1, { player: 'me' }), 400, 'unreadable');
  await refused('null', 400, 'unreadable');
  await refused('{', 400, 'unreadable');
  await refused(entry(1), 403, 'not from here', 'https://elsewhere.example');
  await refused('x'.repeat(2000), 413, 'too long');
  for (let n = 1; n <= 30; n++) await post(entry(n));
  await refused(entry(31), 429, 'busy');
});

test('the game and the service understand each other', async (t) => {
  t.mock.method(globalThis, 'fetch', (url: string, init: RequestInit) =>
    worker.fetch(new Request(url, { ...init, headers: { ...init.headers, origin: 'https://game.example' } }), env));
  let kept: string | null = null;
  const memory = { read: () => kept, write: (v: string) => void (kept = v) };
  const climb: Climb = { seconds: 401.23, falls: 2, parts: [{ seconds: 100.0774, jumps: 80 }, { seconds: 150.0774, jumps: 90 }, { seconds: 151.0752, jumps: 99 }] };
  const a = new OnlineBoard('https://board.example', memory);
  assert.equal(await a.add('fuck', climb), 'rude');
  assert.equal(kept, null);
  const said = (await a.add('Wren', climb)) as Standings;
  assert.deepEqual([said.you!.name, said.you!.ms], ['Wren', 401_230]);
  assert.equal(said.you!.jumps, 269);
  // The reply got lost, so the player tries again, and corrects the name while they are there.
  assert.equal(((await a.add('Wren2', climb)) as Standings).top.length, 1);
  // Another climb is another entry, slower or not, whatever the name.
  const slower = (await a.add('Wren', { ...climb, seconds: 500, parts: null })) as Standings;
  assert.deepEqual(slower.top.map((e) => [e.name, e.you]), [['Wren2', false], ['Wren', true]]);
  assert.equal(slower.you!.rank, 2);
  // Next visit.
  const b = new OnlineBoard('https://board.example', memory);
  assert.equal(b.name, 'Wren');
  assert.equal(((await b.look()) as Standings).you!.rank, 2, 'the latest entry is still marked');
  assert.equal(await b.add('Wren', { ...climb, seconds: 5 }), 'unlikely');
  t.mock.method(globalThis, 'fetch', () => Promise.reject(new Error('offline')));
  assert.equal(await b.look(), 'away');
  assert.ok(COURSE >= 1);
});

// ------------------------------------------------------------------ the last scene

/** Straight to the nest, with somewhere to put scores or not. */
function home(board: Board | null): Game {
  const save = { ...emptySave(), section: 2, time: 400, falls: 3 };
  const g = new Game({ play() {}, chirp() {}, tune() {}, wind() {}, load: () => ({ ...save }), save() {}, board });
  run(g, 1);
  g.update(press);
  for (let i = 0; i < 120 * 30 && g.mode !== 'play'; i++) g.update(i % 40 === 0 ? press : still);
  g.update(press);
  run(g, 0.3);
  const e = g.sim.egg;
  const nest = g.level.plats.find((p) => p.goal === 2)!;
  Object.assign(e, { x: nest.x + nest.w / 2, y: nest.y - 24, vx: 0, vy: 0, ground: -1 });
  for (let i = 0; i < 120 * 30 && !g.finale; i++) g.update(i % 40 === 0 ? press : still);
  assert.ok(g.finale, 'the card came up');
  run(g, 1.5);
  g.draw(1);
  return g;
}
const right = { x: 1, jump: false, pressed: false };
const settle = (): Promise<void> => new Promise((r) => setImmediate(r));

test('with no leaderboard, the end is stats and another go', () => {
  const g = home(null);
  g.update(press);
  assert.equal(g.mode, 'title');
  assert.equal(g.finale, null);
});

test('adding your name is optional', () => {
  const g = home({ name: '', look: () => assert.fail('asked'), add: () => assert.fail('added') });
  for (const c of [right, still, right, still]) g.update(c);
  g.update(press);
  assert.equal(g.mode, 'title');
});

test('a name goes on the board, once it is a fit one', async () => {
  const sent: [string, Climb][] = [];
  const you = { rank: 1, name: 'Wren', ms: 400_000, you: true };
  const g = home({ name: '', look: async () => 'away', add: async (name, climb) => (sent.push([name, climb]), { top: [you], you }) });
  const f = g.finale!;
  g.update(press);
  assert.equal(f.page, 'name');
  g.draw(1);
  assert.ok(f.field, 'somewhere to type');
  f.type('sh1t');
  f.submit();
  assert.equal(f.problem, 'rude');
  f.type('Wren');
  f.submit();
  f.submit();
  await settle();
  assert.equal(sent.length, 1, 'sent once');
  assert.equal(sent[0]![0], 'Wren');
  assert.equal(sent[0]![1].falls, 3);
  assert.equal(f.page, 'board');
  assert.ok(f.standings);
});

test('pointing at a name finds the nearest gap between its letters, and selected letters are marked', () => {
  const g = home({ name: 'Will', look: async () => 'away', add: async () => 'away' });
  const f = g.finale!;
  g.update(press);
  g.draw(1);
  const { x, y, w, h } = f.field!;
  assert.deepEqual([f.letterAt(x), f.letterAt(x + w)], [0, 4]);
  const found = Array.from({ length: w }, (_, i) => f.letterAt(x + i));
  assert.deepEqual([...new Set(found)], [0, 1, 2, 3, 4], 'every gap, in order');
  // Whatever colour the marking is, it changes what is behind the letters.
  const drawn = (): number[] => {
    const s = new Surface(g.view.w, g.view.h, BLACK);
    f.draw(s, g.view.w, y + 60, 'keys', 0.9);
    const b = f.field!;
    return Array.from({ length: w * h }, (_, k) => s.get(b.x + (k % w), b.y + Math.floor(k / w)));
  };
  f.selected = [0, 0];
  const plain = drawn();
  const marked = (): number => drawn().filter((c, k) => c !== plain[k]).length;
  f.selected = [0, 2];
  const two = marked();
  f.selected = [0, 4];
  assert.ok(two > 20 && marked() > two);
});

test('when the board does not answer, the player keeps the name and can try again', async () => {
  const g = home({ name: 'Wren', look: async () => 'away', add: async () => 'away' });
  const f = g.finale!;
  g.update(press);
  f.submit();
  await settle();
  assert.deepEqual([f.page, f.text, f.problem, f.busy], ['name', 'Wren', 'away', false]);
});

test('the dance stays small, on the nest, and has no jumps in it that are not jumps', () => {
  for (const gentle of [false, true]) {
    let was = danceStep(0, gentle);
    for (let b = 0; b <= 16; b += 1 / 72) {
      const d = danceStep(b, gentle);
      assert.ok(Math.abs(d.x) <= 9.01 && d.hop >= 0 && d.hop <= 10);
      assert.ok(Math.abs(d.x - was.x) <= 2.01 && Math.abs(d.hop - was.hop) < 1.5, `smooth at ${b}`);
      was = d;
    }
  }
});
