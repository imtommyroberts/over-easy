/** The last scene, the names it will take, and the service that keeps the scores. */
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { beforeEach, test } from 'node:test';
import { checkName, NAME_LENGTH, tidyName } from '../leaderboard/names.ts';
import worker from '../leaderboard/worker.ts';
import type { Database, Env } from '../leaderboard/worker.ts';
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
      let bound: (string | number)[] = [];
      const st = {
        bind: (...v: (string | number)[]) => ((bound = v), st),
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
  assert.deepEqual(said.top, [{ rank: 1, name: 'Wren', ms: 350_000, falls: 1, rides: 0, you: true }]);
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
  const climb: Climb = { seconds: 401.23, falls: 2, rides: 1 };
  const a = new OnlineBoard('https://board.example', memory);
  assert.equal(await a.add('fuck', climb), 'rude');
  assert.equal(kept, null);
  const said = (await a.add('Wren', climb)) as Standings;
  assert.deepEqual([said.you!.name, said.you!.ms], ['Wren', 401_230]);
  // The reply got lost, so the player tries again, and corrects the name while they are there.
  assert.equal(((await a.add('Wren2', climb)) as Standings).top.length, 1);
  // Another climb is another entry, slower or not, whatever the name.
  const slower = (await a.add('Wren', { ...climb, seconds: 500 })) as Standings;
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

/** Straight to the hatching, with somewhere to put scores or not. */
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
