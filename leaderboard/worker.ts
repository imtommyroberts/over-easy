/**
 * The shared leaderboard: a Cloudflare Worker with one D1 table behind it.
 *
 *   GET  /scores?course=1&player=<id>   the best climbs, and where one entry stands
 *   POST /scores                        add a climb; the reply is the same as GET
 *
 * A browser cannot be trusted, so everything the game checks is checked again here. That keeps rude
 * names and silly times out. It cannot prove that a believable time was really climbed.
 *
 * The time and jumps in each of the three climbs are kept too, in a table of their own called `climbs`.
 * They are private for now: no reply may include anything from it. The README says how to read them.
 */
import { checkName } from './names.ts';

/** The parts of Cloudflare's D1 that this uses. */
interface Statement {
  bind(...values: (string | number | null)[]): Statement;
  first<T>(): Promise<T | null>;
  all<T>(): Promise<{ results: T[] }>;
  run(): Promise<unknown>;
}
export interface Database {
  prepare(sql: string): Statement;
}
export interface Env {
  DB: Database;
  /** Sites that may add scores, separated by spaces. */
  SITES: string;
}

interface Row {
  /** A random id for one climb. The game makes a new one each time, so a person can have many entries. */
  player: string;
  name: string;
  ms: number;
  falls: number;
  rides: number;
  /** Null for entries from before jumps were counted. */
  jumps: number | null;
  at: number;
}

const SHOWN = 10;
/** The robot, which never hesitates, takes over three minutes. */
const FASTEST_MS = 60_000;
const SLOWEST_MS = 100 * 3600_000;
const MOST_JUMPS = 1_000_000;
/** How far the three climbs may be from the whole time. Each is rounded by itself. */
const ROUNDING_MS = 5;
/** Each stork ride means a whole three-minute clock ran out. The slack is for rounding. */
const RIDE_MS = 175_000;
/** New climbs accepted per minute from everybody together, so a script cannot fill the table. */
const PER_MINUTE = 30;

const PLAYER = /^[0-9a-f-]{36}$/;
const whole = (v: unknown, least: number, most: number): v is number => Number.isInteger(v) && (v as number) >= least && (v as number) <= most;

const ORDER = 'ms, at, player';
let ready: Database | null = null;

async function prepare(db: Database): Promise<void> {
  if (ready === db) return;
  await db.prepare(`CREATE TABLE IF NOT EXISTS scores (
    course INTEGER NOT NULL, player TEXT NOT NULL, name TEXT NOT NULL, ms INTEGER NOT NULL,
    falls INTEGER NOT NULL, rides INTEGER NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (course, player))`).run();
  await db.prepare(`CREATE TABLE IF NOT EXISTS climbs (
    course INTEGER NOT NULL, player TEXT NOT NULL, woods_ms INTEGER NOT NULL, woods_jumps INTEGER NOT NULL,
    town_ms INTEGER NOT NULL, town_jumps INTEGER NOT NULL, sky_ms INTEGER NOT NULL, sky_jumps INTEGER NOT NULL,
    PRIMARY KEY (course, player))`).run();
  // The table was made before jumps were counted.
  const { results } = await db.prepare('PRAGMA table_info(scores)').all<{ name: string }>();
  if (!results.some((c) => c.name === 'jumps')) {
    await db.prepare('ALTER TABLE scores ADD COLUMN jumps INTEGER').run().catch((e: unknown) => {
      // Somebody else's visit got there first.
      if (!/duplicate column/i.test(String(e))) throw e;
    });
  }
  await db.prepare('CREATE INDEX IF NOT EXISTS fastest ON scores (course, ms, at)').run();
  await db.prepare('CREATE INDEX IF NOT EXISTS latest ON scores (at)').run();
  ready = db;
}

/** These ids are private: whoever knows one can change that entry. They are never sent out. */
async function standings(db: Database, course: number, player: string): Promise<unknown> {
  const { results } = await db.prepare(`SELECT * FROM scores WHERE course = ? ORDER BY ${ORDER} LIMIT ${SHOWN}`).bind(course).all<Row>();
  const show = (r: Row, rank: number): object => ({ rank, name: r.name, ms: r.ms, falls: r.falls, rides: r.rides, jumps: r.jumps, you: r.player === player });
  const mine = player ? await db.prepare('SELECT * FROM scores WHERE course = ? AND player = ?').bind(course, player).first<Row>() : null;
  let you: object | null = null;
  if (mine) {
    const ahead = await db.prepare('SELECT COUNT(*) AS n FROM scores WHERE course = ? AND (ms, at, player) < (?, ?, ?)')
      .bind(course, mine.ms, mine.at, mine.player).first<{ n: number }>();
    you = show(mine, ahead!.n + 1);
  }
  return { top: results.map((r, i) => show(r, i + 1)), you };
}

interface Part {
  ms: number;
  jumps: number;
}
/** The three climbs, if they are believable and add up to the whole. */
function partsOf(v: unknown, ms: number, jumps: number): Part[] | null {
  if (!Array.isArray(v) || v.length !== 3) return null;
  const parts = v.map((p) => Object(p) as Part);
  if (!parts.every((p) => whole(p.ms, 0, SLOWEST_MS) && whole(p.jumps, 0, MOST_JUMPS))) return null;
  const sum = (key: keyof Part): number => parts.reduce((n, p) => n + p[key], 0);
  return Math.abs(sum('ms') - ms) <= ROUNDING_MS && sum('jumps') === jumps ? parts : null;
}

type Refusal = [status: number, error: string];

async function add(db: Database, raw: string, now: number): Promise<Refusal | { course: number; player: string }> {
  let b: Record<string, unknown>;
  try {
    b = Object(JSON.parse(raw)) as Record<string, unknown>;
  } catch {
    return [400, 'unreadable'];
  }
  const { course, player, name, ms, falls, rides = 0, jumps = null, parts = null } = b;
  if (!whole(course, 1, 1000) || typeof player !== 'string' || !PLAYER.test(player) || typeof name !== 'string') return [400, 'unreadable'];
  const checked = checkName(name);
  if ('problem' in checked) return [422, checked.problem];
  if (!whole(ms, FASTEST_MS, SLOWEST_MS) || !whole(falls, 0, 100_000) || !whole(rides, 0, 100_000) || ms < rides * RIDE_MS) return [422, 'unlikely'];
  // A climb begun before jumps were counted arrives without them.
  if (jumps !== null && !whole(jumps, 1, MOST_JUMPS)) return [422, 'unlikely'];
  const each = parts === null ? null : partsOf(parts, ms, jumps ?? 0);
  if (parts !== null && !each) return [422, 'unlikely'];
  const recent = await db.prepare('SELECT COUNT(*) AS n FROM scores WHERE at > ?').bind(now - 60_000).first<{ n: number }>();
  if (recent!.n >= PER_MINUTE) return [429, 'busy'];
  // The same id twice is one climb sent again, perhaps under a corrected name. It is never a second row.
  await db.prepare(`INSERT INTO scores (course, player, name, ms, falls, rides, jumps, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT (course, player) DO UPDATE SET name = excluded.name,
      falls = CASE WHEN excluded.ms < ms THEN excluded.falls ELSE falls END,
      rides = CASE WHEN excluded.ms < ms THEN excluded.rides ELSE rides END,
      jumps = CASE WHEN excluded.ms < ms THEN excluded.jumps ELSE jumps END,
      at = CASE WHEN excluded.ms < ms THEN excluded.at ELSE at END,
      ms = MIN(excluded.ms, ms)`).bind(course, player, checked.name, ms, falls, rides, jumps, now).run();
  if (each) {
    await db.prepare(`INSERT INTO climbs (course, player, woods_ms, woods_jumps, town_ms, town_jumps, sky_ms, sky_jumps) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT (course, player) DO UPDATE SET woods_ms = excluded.woods_ms, woods_jumps = excluded.woods_jumps,
        town_ms = excluded.town_ms, town_jumps = excluded.town_jumps, sky_ms = excluded.sky_ms, sky_jumps = excluded.sky_jumps
      WHERE excluded.woods_ms + excluded.town_ms + excluded.sky_ms < woods_ms + town_ms + sky_ms`)
      .bind(course, player, ...each.flatMap((p) => [p.ms, p.jumps])).run();
  }
  return { course, player };
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const origin = req.headers.get('origin') ?? '';
    const known = env.SITES.split(' ').includes(origin);
    const headers: Record<string, string> = { 'content-type': 'application/json', 'cache-control': 'no-store', vary: 'origin' };
    if (known) headers['access-control-allow-origin'] = origin;
    const reply = (status: number, body: unknown): Response => new Response(JSON.stringify(body), { status, headers });

    if (req.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: { ...headers, 'access-control-allow-methods': 'GET, POST', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '86400' } });
    }
    const url = new URL(req.url);
    if (url.pathname !== '/scores') return reply(404, { error: 'nothing here' });
    try {
      if (req.method === 'GET') {
        const course = Number(url.searchParams.get('course'));
        const player = url.searchParams.get('player') ?? '';
        if (!whole(course, 1, 1000) || (player && !PLAYER.test(player))) return reply(400, { error: 'unreadable' });
        await prepare(env.DB);
        return reply(200, await standings(env.DB, course, player));
      }
      if (req.method !== 'POST') return reply(405, { error: 'no' });
      if (!known) return reply(403, { error: 'not from here' });
      const raw = await req.text();
      if (raw.length > 1000) return reply(413, { error: 'too long' });
      await prepare(env.DB);
      const done = await add(env.DB, raw, Date.now());
      if (Array.isArray(done)) return reply(done[0], { error: done[1] });
      return reply(200, await standings(env.DB, done.course, done.player));
    } catch (e) {
      console.error(e);
      return reply(500, { error: 'broken' });
    }
  },
};
