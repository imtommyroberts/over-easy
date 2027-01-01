/**
 * Every kind of thing a climb can be made of: what it is called, what can be set on it, and what it
 * builds. `layout.ts` lists the things in each climb, one to a line, and the level editor offers
 * whatever is in here, so anything added to this file can be placed by hand straight away.
 */
import { LAYERS } from '../art/layers.ts';
import type { LayerKey } from '../art/layers.ts';
import { WHEEL } from './builder.ts';
import type { Builder } from './builder.ts';
import { FIELD } from './types.ts';
import type { DecorLayer } from './types.ts';

/** One line of a layout. Heights (`h`) are measured up from the floor of the climb. */
export interface Thing {
  look: string;
  /** Its numbers and its words, by the name of the field. */
  n: Record<string, number>;
  s: Record<string, string>;
}

export interface Field {
  key: string;
  label: string;
  /** What a new one starts with. Its type says whether the field holds a number or words. */
  start: number | string;
  min: number;
  max: number;
  step: number;
  /** The only values allowed, and what to call them. */
  options?: readonly (readonly [string | number, string])[];
}

/** Where something is, for pointing at it. `top` is a height, and `tall` goes down from it. */
export interface Box {
  x: number;
  top: number;
  w: number;
  tall: number;
}

export type Group = 'Ledges' | 'Ledges that move' | 'Dangers' | 'Air' | 'Birds' | 'Decoration' | 'Fixed';

export interface Kind {
  look: string;
  name: string;
  /** Which climb it belongs to, or -1 for all of them. */
  climb: number;
  group: Group;
  fields: readonly Field[];
  build(b: Builder, t: Thing): void;
  box(t: Thing): Box;
  /** The height it stands on, for things that rest on a ledge and should move along with it. */
  foot?(t: Thing): number;
  /** Something can stand on it, and it stays put. */
  firm: boolean;
}

const number = (key: string, label: string, start: number, min: number, max: number, step = 1): Field => ({ key, label, start, min, max, step });
const choice = (key: string, label: string, options: readonly (readonly [string | number, string])[]): Field => ({ key, label, start: options[0]![0], min: -1, max: 1, step: 1, options });
const words = (key: string, label: string, start: string): Field => ({ key, label, start, min: 0, max: 0, step: 1 });

const X = number('x', 'Across', 140, -40, 330);
const H = number('h', 'Height', 0, 0, 2400);
const W = (start: number, min = 14, max = 180): Field => number('w', 'Width', start, min, max);
const SEED = number('seed', 'Variation', 0, 0, 999);
const SIDE = choice('side', 'Grows from its', [['l', 'left end'], ['r', 'right end']]);
const WALL = choice('side', 'Fixed at its', [['l', 'left end'], ['r', 'right end']]);
const PHASE = number('phase', 'Head start', 0, 0, 1, 0.05);
const PERIOD = (start: number, label = 'Seconds per round'): Field => number('period', label, start, 1, 20, 0.1);
const SWAY = (ax: number, ay: number, period: number): Field[] => [number('ax', 'Sways sideways', ax, 0, 120), number('ay', 'Bobs up and down', ay, 0, 60), PERIOD(period), PHASE];
const RISE = (start: number): Field => number('rise', 'Throws you up', start, 40, 260);
const RUN = number('run', 'Runs sideways', 0, -90, 90);

type Build = (b: Builder, n: Record<string, number>, s: Record<string, string>) => void;
type Shape = (n: Record<string, number>, s: Record<string, string>) => Box;

/** Most ledges: a strip as wide as the platform with `below` pixels hanging under it. */
const strip = (below: number, above = 3): Shape => (n) => ({ x: n.x!, top: n.h! + above, w: n.w!, tall: below + above });

const kinds: Kind[] = [];
const add = (climb: number, group: Group, look: string, name: string, fields: readonly Field[], build: Build, box: Shape, extra: { foot?: (n: Record<string, number>, s: Record<string, string>) => number; firm?: boolean } = {}): void => {
  const { foot } = extra;
  kinds.push({
    look, name, climb, group, fields,
    build: (b, t) => build(b, t.n, t.s),
    box: (t) => box(t.n, t.s),
    ...(foot && { foot: (t: Thing) => foot(t.n, t.s) }),
    firm: extra.firm ?? group === 'Ledges',
  });
};
const side = (s: Record<string, string>): 'l' | 'r' => (s.side === 'r' ? 'r' : 'l');
const sway = (n: Record<string, number>) => ({ kind: 'sway', ax: n.ax!, ay: n.ay!, period: n.period!, phase: n.phase! }) as const;

// ---------------------------------------------------------------- the woods

add(0, 'Ledges', 'branch', 'Branch', [X, H, W(52), SIDE], (b, n, s) => b.ledge('branch', n.x!, n.h!, n.w!, side(s)), strip(14, 6));
add(0, 'Ledges', 'shelf', 'Bracket fungus', [X, H, W(26), SEED], (b, n) => (b.ledge('shelf', n.x!, n.h!, n.w!).seed = n.seed!), strip(16));
add(0, 'Ledges', 'nestbox', 'Nest box', [X, H, W(24, 18, 40)], (b, n) => b.ledge('nestbox', n.x!, n.h!, n.w!), strip(24));
add(0, 'Ledges', 'sapling', 'Bending branch', [X, H, W(48), SIDE, number('sag', 'Bends by', 18, 0, 40)], (b, n, s) => b.bendy('sapling', n.x!, n.h!, n.w!, side(s), n.sag!), strip(12));
add(0, 'Ledges', 'twig', 'Crumbling twig', [X, H, W(34), SIDE], (b, n, s) => b.crumbly('twig', n.x!, n.h!, n.w!, side(s)), strip(10));
add(0, 'Ledges', 'cap', 'Bouncy mushroom', [X, H, W(26, 18, 60), RISE(92)], (b, n) => b.bouncy('cap', n.x!, n.h!, n.w!, n.rise!), strip(12), { foot: (n) => n.h! - 11, firm: false });
add(0, 'Ledges', 'log', 'Log', [X, H, W(42, 24, 90), number('tall', 'Tall', 14, 8, 40)], (b, n) => b.block('log', n.x!, n.h!, n.w!, n.tall!), (n) => ({ x: n.x!, top: n.h!, w: n.w!, tall: n.tall! }));
add(0, 'Ledges', 'stump', 'Tree stump', [X, H, W(42, 24, 90), number('tall', 'Tall', 34, 8, 60)], (b, n) => b.block('stump', n.x!, n.h!, n.w!, n.tall!), (n) => ({ x: n.x!, top: n.h!, w: n.w!, tall: n.tall! }));
add(0, 'Ledges that move', 'nest', 'Hanging nest', [X, H, W(24, 18, 40), ...SWAY(18, 2, 4)], (b, n) => b.mover('nest', n.x!, n.h!, n.w!, sway(n)), strip(12));
add(0, 'Dangers', 'bramble', 'Bramble', [X, H, W(9, 4, 60), choice('dir', 'Knocks you', [[0, 'away'], [-1, 'left'], [1, 'right']]), SEED], (b, n) => (b.bramble(n.x!, n.h!, n.w!, n.dir!).seed = n.seed!), (n) => ({ x: n.x!, top: n.h! + 8, w: n.w!, tall: 8 }), { foot: (n) => n.h! });
add(0, 'Dangers', 'acorn', 'Jay with acorns', [X, H, number('drop', 'Acorns fall', 150, 30, 300), PERIOD(3, 'Seconds between acorns'), PHASE, SEED],
  (b, n) => (b.acorns(n.x!, n.h!, n.h! - n.drop!, n.period!, n.phase!).seed = n.seed!), (n) => ({ x: n.x! - 10, top: n.h! + 20, w: 20, tall: 26 }), { foot: (n) => n.h! - n.drop! });

// ---------------------------------------------------------------- the town

add(1, 'Ledges', 'balcony', 'Balcony', [X, H, W(40, 18), WALL], (b, n, s) => b.ledge('balcony', n.x!, n.h!, n.w!, side(s)), strip(14, 13));
add(1, 'Ledges', 'sill', 'Window sill', [X, H, W(24), WALL, SEED], (b, n, s) => (b.ledge('sill', n.x!, n.h!, n.w!, side(s)).seed = n.seed!), strip(12, 5));
add(1, 'Ledges', 'peg', 'Peg', [X, H, W(16, 8, 40)], (b, n) => b.ledge('peg', n.x!, n.h!, n.w!, 'l'), strip(6, 4));
add(1, 'Ledges', 'bridge', 'Footbridge', [X, H, W(60, 38)], (b, n) => b.ledge('bridge', n.x!, n.h!, n.w!), strip(18));
add(1, 'Ledges', 'roof', 'Rooftop', [X, H, W(28), SEED], (b, n) => (b.ledge('roof', n.x!, n.h!, n.w!).seed = n.seed!), strip(18, 8));
add(1, 'Ledges', 'beam', 'Tower beam', [X, H, W(28), WALL, SEED], (b, n, s) => (b.ledge('beam', n.x!, n.h!, n.w!, side(s)).seed = n.seed!), strip(14));
add(1, 'Ledges', 'lamp', 'Street lamp', [X, H, W(18, 12, 30)], (b, n) => b.ledge('lamp', n.x!, n.h!, n.w!), strip(14));
add(1, 'Ledges', 'sign', 'Shop sign', [X, H, W(24, 18, 40), SEED], (b, n) => (b.ledge('sign', n.x!, n.h!, n.w!).seed = n.seed!), strip(19));
add(1, 'Ledges', 'crate', 'Crate', [X, H, W(24, 16, 60), number('tall', 'Tall', 20, 8, 60)], (b, n) => b.block('crate', n.x!, n.h!, n.w!, n.tall!), (n) => ({ x: n.x!, top: n.h!, w: n.w!, tall: n.tall! }));
add(1, 'Ledges', 'house', 'Birdhouse', [X, H, W(62, 40, 100), number('tall', 'Tall', 214, 60, 400), SEED, choice('side', 'Stands on the', [['l', 'left'], ['r', 'right']])],
  (b, n, s) => (b.block('house', n.x!, n.h!, n.w!, n.tall!, side(s)).seed = n.seed!), (n) => ({ x: n.x!, top: n.h!, w: n.w!, tall: n.tall! }));
add(1, 'Ledges', 'tile', 'Crumbling tiles', [X, H, W(24)], (b, n) => b.crumbly('tile', n.x!, n.h!, n.w!), strip(8));
add(1, 'Ledges', 'plank', 'Crumbling plank', [X, H, W(26)], (b, n) => b.crumbly('plank', n.x!, n.h!, n.w!), strip(8));
add(1, 'Ledges', 'awning', 'Bouncy awning', [X, H, W(44, 24, 80), RISE(100)], (b, n) => b.bouncy('awning', n.x!, n.h!, n.w!, n.rise!), strip(12), { firm: false });
add(1, 'Ledges', 'hen', 'Sleeping hen', [X, H, W(38, 24, 60), RISE(170)], (b, n) => b.bouncy('hen', n.x!, n.h!, n.w!, n.rise!), strip(33), { firm: false });
add(1, 'Ledges', 'washing', 'Washing line', [X, H, W(140, 60, 240), number('sag', 'Sags by', 9, 0, 30), RUN, SEED], (b, n) => (b.rope('washing', n.x!, n.h!, n.w!, n.sag!, n.run!).seed = n.seed!), (n) => ({ x: n.x!, top: n.h! + 5, w: n.w!, tall: n.sag! + 16 }), { firm: false });
add(1, 'Ledges', 'wire', 'Wire', [X, H, W(100, 40, 240), number('sag', 'Sags by', 7, 0, 30), RUN], (b, n) => b.rope('wire', n.x!, n.h!, n.w!, n.sag!, n.run!), (n) => ({ x: n.x!, top: n.h! + 8, w: n.w!, tall: n.sag! + 14 }), { firm: false });
add(1, 'Ledges that move', 'shutter', 'Shutter', [X, H, W(26), WALL, number('open', 'Seconds open', 2.2, 0.5, 10, 0.1), PERIOD(3.6), PHASE],
  (b, n, s) => b.timed('shutter', n.x!, n.h!, n.w!, side(s), Math.min(n.open!, n.period!), n.period!, n.phase!), strip(13));
add(1, 'Ledges that move', 'bucket', 'Bucket lift', [X, H, W(20, 14, 40), number('rise', 'Goes up by', 100, 20, 300), PERIOD(8), PHASE], (b, n) => b.mover('bucket', n.x!, n.h!, n.w!, { kind: 'lift', rise: n.rise!, period: n.period!, phase: n.phase! }), strip(14, 14));
add(1, 'Ledges that move', 'pendulum', 'Pendulum', [X, H, W(24, 18, 40), ...SWAY(24, 2, 3.2)], (b, n) => b.mover('pendulum', n.x!, n.h!, n.w!, sway(n)), strip(22));
add(1, 'Ledges that move', 'gear', 'Gear', [X, H, W(26, 20, 40), ...SWAY(18, 4, 3)], (b, n) => b.mover('gear', n.x!, n.h!, n.w!, sway(n)), strip(30));
add(1, 'Ledges that move', 'wheel', 'Great wheel', [{ ...X, label: 'Hub at' }, { ...H, label: 'Height of the hub' }, W(24, 18, 40), number('count', 'Steps', 4, 1, 8), PERIOD(9)],
  (b, n) => b.wheel(n.x!, n.h!, n.w!, n.count!, n.period!), (n) => ({ x: n.x! - WHEEL - n.w! / 2, top: n.h! + WHEEL + 4, w: WHEEL * 2 + n.w!, tall: WHEEL * 2 + 10 }));
add(1, 'Dangers', 'cuckoo', 'Cuckoo', [{ ...X, label: 'Wall at' }, H, choice('side', 'Door in the wall on its', [['l', 'left'], ['r', 'right']]), PERIOD(2.6, 'Seconds between calls'), PHASE],
  (b, n, s) => b.cuckoo(side(s), n.x!, n.h!, n.period!, n.phase!), (n, s) => ({ x: s.side === 'r' ? n.x! - 14 : n.x! - 12, top: n.h! + 18, w: 26, tall: 17 }), { foot: (n) => n.h! });

// ---------------------------------------------------------------- the sky

add(2, 'Ledges', 'cloud', 'Cloud', [X, H, W(32)], (b, n) => b.ledge('cloud', n.x!, n.h!, n.w!), strip(13, 4));
add(2, 'Ledges', 'wisp', 'Crumbling cloud', [X, H, W(30)], (b, n) => b.crumbly('wisp', n.x!, n.h!, n.w!), strip(12, 4));
add(2, 'Ledges', 'bough', 'Birch branch', [X, H, W(28), SIDE], (b, n, s) => b.ledge('bough', n.x!, n.h!, n.w!, side(s)), strip(14, 5));
add(2, 'Ledges', 'storm', 'Storm cloud', [X, H, W(36, 24, 80), PERIOD(3.4, 'Seconds between flashes'), PHASE], (b, n) => b.storm(n.x!, n.h!, n.w!, n.period!, n.phase!), strip(15, 4));
add(2, 'Ledges that move', 'kite', 'Kite', [X, H, W(26, 18, 44), ...SWAY(12, 3, 4.4)], (b, n) => b.mover('kite', n.x!, n.h!, n.w!, sway(n)), strip(19));
add(2, 'Ledges that move', 'basket', 'Balloon basket', [X, H, W(30, 20, 50), ...SWAY(0, 8, 6)], (b, n) => b.mover('basket', n.x!, n.h!, n.w!, sway(n)), strip(14));
add(2, 'Ledges that move', 'balloon', 'Bouncy balloon', [X, H, W(54, 40, 70), RISE(124), ...SWAY(0, 8, 6)], (b, n) => b.bouncy('balloon', n.x!, n.h!, n.w!, n.rise!, { path: sway(n) }), strip(80));
add(2, 'Ledges that move', 'geese', 'Line of geese', [H, number('speed', 'Speed, minus for left', 46, -120, 120), number('gap', 'Space between them', 96, 60, 480), number('offset', 'Moved along by', 0, 0, 480), number('climb', 'Climbs while crossing', 0, 0, 500)],
  (b, n) => {
    // Gaps are regular, so there is always another one coming.
    for (let x = 0; x < 480; x += n.gap!) b.mover('goose', -80 + ((x + n.offset!) % 480), n.h!, 28, { kind: 'loop', x0: -80, x1: 400, speed: n.speed!, bob: 2, climb: n.climb! });
  }, (n) => ({ x: 0, top: n.h! + n.climb! + 8, w: 320, tall: n.climb! + 22 }));
add(2, 'Ledges that move', 'feathers', 'Falling feathers', [X, H, number('drop', 'Falls by', 74, 30, 400), number('count', 'How many', 2, 1, 6), PERIOD(5.6, 'Seconds to fall')],
  (b, n) => b.feathers(n.x!, n.h!, n.h! - n.drop!, n.count!, n.period!), (n) => ({ x: n.x!, top: n.h! + 4, w: 26, tall: n.drop! + 12 }));
add(2, 'Air', 'updraft', 'Warm air', [X, H, W(40, 16, 160), number('tall', 'Tall', 90, 30, 500)], (b, n) => b.updraft(n.x!, n.w!, n.h!, n.h! + n.tall!), (n) => ({ x: n.x!, top: n.h! + n.tall!, w: n.w!, tall: n.tall! }));
add(2, 'Air', 'gust', 'Gusts of wind', [H, number('tall', 'Tall', 200, 30, 2400), number('force', 'Strength, minus for left', 40, -90, 90), PERIOD(5, 'Seconds between gusts'), PHASE],
  (b, n) => b.gust(n.h!, n.h! + n.tall!, n.force!, n.period!, n.phase!), (n) => ({ x: 0, top: n.h! + n.tall!, w: 320, tall: n.tall! }));
add(2, 'Air', 'sock', 'Sock that shows the wind', [X, H], (b, n) => b.sock(n.x!, n.h!), (n) => ({ x: n.x! - 10, top: n.h! + 30, w: 20, tall: 30 }), { foot: (n) => n.h! });

// ---------------------------------------------------------------- anywhere

add(-1, 'Birds', 'bird', 'Bird with something to say', [X, H, choice('face', 'Looks', [[1, 'right'], [-1, 'left']]), choice('hat', 'Hat', [['none', 'none'], ['cap', 'cap'], ['bonnet', 'bonnet'], ['bowler', 'bowler'], ['chef', 'chef']]), words('say', 'Says', 'Nice day for it.')],
  (b, n, s) => b.bird(n.x!, n.h!, n.face!, s.hat!, s.say!), (n) => ({ x: n.x! - 7, top: n.h! + 14, w: 14, tall: 14 }), { foot: (n) => n.h! });
/** How far outside the field a decoration may be, to lean in from the edge. */
export const SIDE_ROOM = 60;
const LAYER: Field = {
  ...choice('layer', 'Layer', [
    ['backdrop', 'Backdrop'], ['midground', 'Mid ground'], ['back', 'Gameplay, behind the player'], ['front', 'Gameplay, in front of the player'], ['foreground', 'Foreground'],
  ]),
  start: 'back',
};
/** The size of a decoration depends on its picture, which only whoever draws it knows. */
add(-1, 'Decoration', 'decor', 'Decoration', [{ ...X, min: -SIDE_ROOM, max: FIELD + SIDE_ROOM }, { ...H, min: -SIDE_ROOM }, words('art', 'Sprite', 'The woods/Flower/Head'), choice('face', 'Faces', [[1, 'as drawn'], [-1, 'the other way']]), LAYER],
  (b, n, s) => b.decorate(s.art!, n.x!, n.h!, n.face! < 0, s.layer as DecorLayer), (n) => ({ x: n.x! - 8, top: n.h! + 16, w: 16, tall: 16 }), // Only what is in the same layer as a ledge can be standing on it.
  { foot: (n, s) => (s.layer === 'back' || s.layer === 'front' ? n.h! : -Infinity) });

// The hollow trunk and the clock tower are part of the scenery around them, so the editor leaves them be.
const PART = [X, H, W(14, 14, 14), number('tall', 'Tall', 200, 20, 500), SIDE];
add(0, 'Fixed', 'bark', 'Hollow trunk', PART, (b, n, s) => b.block('bark', n.x!, n.h!, n.w!, n.tall!, side(s)), (n) => ({ x: n.x!, top: n.h!, w: n.w!, tall: n.tall! }));
add(1, 'Fixed', 'tower', 'Clock tower', PART, (b, n, s) => b.block('tower', n.x!, n.h!, n.w!, n.tall!, side(s)), (n) => ({ x: n.x!, top: n.h!, w: n.w!, tall: n.tall! }));

/** The layer a piece is in. Only decorations can be anywhere but with the player. */
export const layerOfThing = (t: Thing): LayerKey => LAYERS.find((l) => l.key === t.s.layer)?.key ?? 'gameplay';

export const KINDS: ReadonlyMap<string, Kind> = new Map(kinds.map((k) => [k.look, k]));

// ---------------------------------------------------------------- reading and writing

/** A line of a climb: a thing, or a comment or gap to be kept as it is. */
export type Line = Thing | string;
export const isThing = (l: Line): l is Thing => typeof l !== 'string';

const PART_OF_LINE = /\s+(\w+)=(?:"([^"]*)"|([^\s"]+))/y;
/** Longest thing a bird may say. Any more and the bubble covers the climb. */
export const LONGEST = 90;
/** What words may be made of, given that they end up inside a file of code. */
const PLAIN = /^[ !#%-[\]_a-z{|}~]*$/;
export const plain = (text: string): string => [...text].filter((c) => PLAIN.test(c)).join('').slice(0, LONGEST);

/** Pieces that used to be called something else, so that edits kept in a browser from before still open. */
const RENAMED: Record<string, string> = { bell: 'hen' };

/** Throws, saying which line, if anything is not as it should be. */
export function readClimb(text: string, climb: number): Line[] {
  return text.replace(/^\n|\n$/g, '').split('\n').map((line, i) => {
    if (!line.trim() || line.startsWith('#')) return line;
    const wrong = (why: string): Error => new Error(`Line ${i + 1} of climb ${climb + 1}, "${line}": ${why}`);
    const word = /^\w+/.exec(line)?.[0] ?? '';
    const look = RENAMED[word] ?? word;
    const kind = KINDS.get(look);
    if (!kind || (kind.climb >= 0 && kind.climb !== climb)) throw wrong('there is no such thing here');
    const t: Thing = { look, n: {}, s: {} };
    PART_OF_LINE.lastIndex = word.length;
    let end = word.length;
    for (let m; (m = PART_OF_LINE.exec(line)); end = PART_OF_LINE.lastIndex) {
      const key = m[1]!;
      const value = m[2] ?? m[3]!;
      const f = kind.fields.find((x) => x.key === key);
      if (!f) throw wrong(`it has no ${key}`);
      if (typeof f.start === 'number') {
        const v = Number(value);
        if (!value || !(v >= f.min && v <= f.max)) throw wrong(`${key} should be from ${f.min} to ${f.max}`);
        t.n[key] = v;
      } else {
        if (value !== plain(value)) throw wrong(`${key} has letters in it that cannot be used`);
        t.s[key] = value;
      }
      if (f.options && !f.options.some(([v]) => String(v) === value)) throw wrong(`${key} cannot be ${value}`);
    }
    if (line.slice(end).trim()) throw wrong(`cannot make sense of "${line.slice(end).trim()}"`);
    for (const f of kind.fields) if (!(f.key in t.n) && !(f.key in t.s)) throw wrong(`${f.key} is missing`);
    return t;
  });
}

export function writeThing(t: Thing): string {
  const kind = KINDS.get(t.look)!;
  return [t.look, ...kind.fields.map((f) => {
    if (typeof f.start === 'number') return `${f.key}=${Number(t.n[f.key]!.toFixed(3))}`;
    const v = t.s[f.key]!;
    return `${f.key}=${/^\w+$/.test(v) ? v : `"${v}"`}`;
  })].join(' ');
}

export const writeClimb = (lines: readonly Line[]): string => `\n${lines.map((l) => (isThing(l) ? writeThing(l) : l)).join('\n')}\n`;

/** A new one, set up the usual way. */
export function newThing(look: string): Thing {
  const t: Thing = { look, n: {}, s: {} };
  for (const f of KINDS.get(look)!.fields) {
    if (typeof f.start === 'number') t.n[f.key] = f.start;
    else t.s[f.key] = f.start;
  }
  return t;
}
