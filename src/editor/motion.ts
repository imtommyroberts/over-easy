/**
 * How each sprite moves, for the sprite editor's overview and its "In the game" picture.
 *
 * Most sprites need nothing here. Poses that end in a number ("Idle 1", "Idle 2") are frames and play as a loop,
 * and a character rests in its first pose and shows off the others in turn. The tables are only for what cannot be
 * told from the names. Names that are no longer in the sprite list are passed over, so old lines do no harm.
 */
import { CLEAR, Surface } from '../engine/surface.ts';
import { art, bend, box, BOXES, fill, ledge, LEDGES, REPEATS, SPANS, stand, stretch, turn } from '../game/art/art.ts';
import type { BoxId, LedgeId, RepeatId, SpanId, SpriteId } from '../game/art/art.ts';
import { drawGoose, drawStork } from '../game/art/birds.ts';
import { drawEgg, EGG_X, EGG_Y, restPose } from '../game/art/egg.ts';
import type { EggPose } from '../game/art/egg.ts';
import { BREEZE } from '../game/art/layers.ts';

/** One picture, and how many seconds it stays. */
export interface Still {
  art: Surface;
  secs: number;
}

/** What a sprite is called without its pose: `Birds/Owl` for `Birds/Owl/Idle`. */
export const thingOf = (id: string): string => id.split('/').slice(0, 2).join('/');
const poseOf = (id: string): string => id.split('/')[2] ?? '';
/** What frames of one movement share: `Running` for `Running 1`. */
const stem = (pose: string): string => pose.replace(/ (\d+|up|down)$/i, '');

/** Seconds to a frame for effects and weather. */
const STEP = 0.1;
/** Birds all keep the same beat, and do these in half the time. */
const BEAT = 0.25;
const QUICK = /\b(flying|running|wings)\b/i;

/** Things that are not characters but do change, with the seconds each pose or set of frames is held. One line alone is what to show instead of the first pose. */
const SCENES: Record<string, readonly (readonly [string, number])[]> = {
  'The woods/Eyes in the dark': [['Looking left', 1], ['Looking right', 1]],
  'The town/Hen': [['Asleep', 1.8], ['Awake', 0.9]],
  'The town/Cuckoo door': [['Shut', 1.2], ['Open', 0.8]],
  'The town/Shutter': [['Open', 1.4], ['About to shut', 0.6], ['Shut', 0.9]],
  'The town/Cuckoo': [['Peeping', 1]],
  'The town/Wire': [['Post', 1]],
  'The town/Star': [['Faint', 0.5], ['Bright', 0.4], ['Twinkling', 0.3]],
  'Effects/Dust': [['Large', 0.15], ['Medium', 0.15], ['Small', 0.15], ['Tiny', 0.15]],
  'Effects/Loose leaf': [['Left', 0.3], ['Right', 0.3]],
  'Effects/Loose feather': [['Rising', 0.3], ['Level', 0.2], ['Dipping', 0.3], ['Level', 0.2]],
  'Effects/Gust': [['Gathering', 0.4], ['Blowing', 0.5]],
  'Interface/Thumb button': [['Up', 1], ['Held down', 0.4]],
  'Interface/Choice': [['Waiting', 0.9], ['Picked', 0.9]],
};

/** Characters' belongings, which are not poses. */
const NOT_POSES = ['Birds/Hats', 'The egg/Broken shell'];
const acts = (thing: string): boolean => /^(birds|the egg|the bird)\b/i.test(thing) && !NOT_POSES.includes(thing);

const pic = (id: string): Surface => art(id as SpriteId);

// ---------------------------------------------------------------- movement made by code

/** `n` pictures of something drawn by `paint`, which is told how far through it is (0 to 1). */
const filmed = (n: number, secs: number, w: number, h: number, paint: (s: Surface, u: number) => void): Still[] =>
  Array.from({ length: n }, (_, i) => {
    const s = new Surface(w, h).at(Math.floor(w / 2), h - 8);
    paint(s, i / n);
    return { art: s, secs: secs / n };
  });
const wave = (u: number): number => Math.sin(u * Math.PI * 2);

const TURNS = ['The town/Gear/Wheel', 'The town/Great wheel/Rim', 'The town/Washing line/Wheel'];
const SPRINGS = ['The woods/Mushroom', 'The town/Awning'];
const SWINGS = ['The town/Washing'];

/** A single drawing that the game turns, squashes or sways. */
function moved(id: string): Still[] | null {
  const a = pic(id);
  const of = id as SpriteId;
  const film = (n: number, secs: number, paint: (s: Surface, u: number) => void): Still[] => filmed(n, secs, a.w + 16, a.h + 20, paint);
  if (TURNS.includes(id)) return film(36, 5.7, (s, u) => turn(s, of, 0, -a.h / 2, u * Math.PI * 2));
  if (SPRINGS.includes(thingOf(id)) && a.w > 8) {
    const give = (t: number): number => Math.exp(-t * 6) * Math.cos(t * 26);
    return [...film(14, 0.8, (s, u) => stretch(s, of, 0, 0, give(u * 0.8) * 4, -give(u * 0.8) * 3)), ...film(1, 0.9, (s) => stand(s, of, 0, 0))];
  }
  if (SWINGS.includes(thingOf(id))) return film(12, 3.7, (s, u) => bend(s, of, 0, 0, (_u, v) => ({ x: v > 0.5 ? wave(u) * 1.2 : 0, y: 0 })));
  const loose = BREEZE[of];
  if (loose) return film(16, 4, (s, u) => bend(s, of, 0, 0, (x, y) => (loose === 'tip' ? { x: 0, y: wave(u) * 2 * x } : { x: wave(u) * 2 * (loose === 'top' ? 1 - y : y), y: 0 })));
  return null;
}

const egg = (p: Partial<EggPose>, secs: number): Still => ({ art: drawEgg({ ...restPose(), ...p }), secs });
const strides = (legs: 'run' | 'fall', times: number): Still[] =>
  Array.from({ length: times * 4 }, (_, i) => egg({ legs, stride: (i % 4) * (Math.PI / 4), lean: legs === 'run' ? 1.5 : 0 }, STEP));
const splat: Partial<EggPose> = { legs: 'splat', sx: 1.5, sy: 0.58 };

/** Things the game puts together from several drawings. */
const WHOLE: Record<string, () => Still[]> = {
  'The egg/Egg': () => [egg({}, 1.6), egg({ eyes: 'shut' }, 0.13)],
  'The egg/Eyes': () => [egg({}, 1.2), egg({ eyes: 'shut' }, 0.13), egg({}, 0.6), egg({ eyes: 'wide' }, 0.8), egg({ eyes: 'dizzy' }, 0.8)],
  'The egg/Legs': () => [egg({}, 0.8), ...strides('run', 3), egg({ legs: 'rise' }, 0.5), ...strides('fall', 1), egg(splat, 0.5), egg({ legs: 'grip' }, 0.6)],
  'The egg/Crack': () => [0, 1, 2, 3, 4, 5].map((cracks) => egg({ cracks }, cracks === 5 ? 1.2 : 0.4)),
  'Birds in flight/Stork': () => Array.from({ length: 12 }, (_, i) => ({ art: drawStork((i / 12) * Math.PI * 2), secs: 1 / 12 })),
  'Birds in flight/Goose': () => Array.from({ length: 12 }, (_, i) => ({ art: drawGoose((i / 12) * Math.PI * 2), secs: 0.06 })),
  'The town/Clock': () => {
    const face = pic('The town/Clock/Face');
    return Array.from({ length: 48 }, (_, i) => {
      const s = new Surface(face.w, face.h).at(Math.floor(face.w / 2), Math.floor(face.h / 2));
      stand(s, 'The town/Clock/Face', 0, face.h / 2);
      turn(s, 'The town/Clock/Long hand', 0, 0, (i / 48) * Math.PI * 2, true);
      turn(s, 'The town/Clock/Short hand', 0, 0, (i / 4) * Math.PI * 2, true);
      stand(s, 'The town/Clock/Middle', 0, 2);
      return { art: s, secs: 0.2 };
    });
  },
  'The town/Flag': () => {
    const pole = pic('The town/Flag/Pole');
    const cloth = pic('The town/Flag/Cloth');
    return filmed(10, 1, cloth.w * 2 + 12, pole.h + 12, (s, u) => {
      stand(s, 'The town/Flag/Pole', 1, 0);
      bend(s, 'The town/Flag/Cloth', 2 + cloth.w / 2, cloth.h + 2 - pole.h, (x) => ({ x: 0, y: Math.sin(u * Math.PI * 2 - x * 7.6) * 1.3 * x }));
    });
  },
  'The sky/Odd sock': () => {
    const stick = pic('The sky/Odd sock/Stick');
    const on = (pose: string, secs: number): Still => {
      const sock = pic(`The sky/Odd sock/${pose}`);
      const s = new Surface(sock.w + 4, stick.h + sock.h + 4).at(Math.floor(sock.w / 2) + 2, stick.h + sock.h + 2);
      stand(s, 'The sky/Odd sock/Stick', 0, 0);
      stand(s, `The sky/Odd sock/${pose}` as SpriteId, 0, sock.h - stick.h);
      return { art: s, secs };
    };
    const both = (pose: string): Still[] => [1, 2, 1, 2, 1, 2].map((n) => on(`${pose} ${n}`, 0.13));
    return [on('Hanging', 1), ...both('Stirring'), ...both('Flying'), ...both('Flying')];
  },
};

// ---------------------------------------------------------------- putting a film together

/** Every set of frames by its shared name, in the order of the list. */
function sets(ids: readonly string[]): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const id of ids) {
    const k = stem(poseOf(id));
    out.set(k, [...(out.get(k) ?? []), id]);
  }
  return out;
}

/** Hold one drawing, or go round a set of frames, for about that long. */
function hold(ids: readonly string[], secs: number): Still[] {
  if (ids.length === 1) return [{ art: pic(ids[0]!), secs }];
  const each = !acts(thingOf(ids[0]!)) ? STEP : QUICK.test(ids[0]!) ? BEAT / 2 : BEAT;
  const rounds = Math.max(1, Math.round(secs / (each * ids.length)));
  return Array.from({ length: rounds }, () => ids.map((id) => ({ art: pic(id), secs: each }))).flat();
}

/** A character at rest, showing off everything else it can do. */
function acting(ids: readonly string[]): Still[] {
  const [rest, ...others] = [...sets(ids).values()] as [string[], ...string[][]];
  if (!others.length) return hold(rest, 1);
  const out = hold(rest, 2);
  for (const set of others) {
    const pose = poseOf(set[0]!);
    if (set.length === 1 && /^blink/i.test(pose)) out.push(...hold(set, 0.13));
    else if (set.length === 1 && /^talk/i.test(pose)) for (let i = 0; i < 5; i++) out.push(...hold(set, 0.09), { art: pic(rest[0]!), secs: 0.09 });
    else out.push(...hold(set, set.length > 1 ? 1 : 0.6));
    out.push(...hold(rest, 0.7));
  }
  return out;
}

/** All the letters at once. */
function specimen(ids: readonly string[]): Still[] {
  const all = ids.map(pic);
  const tall = Math.max(...all.map((a) => a.h));
  const wide = Math.max(20, Math.ceil(Math.sqrt(all.reduce((n, a) => n + a.w + 2, 0) * (tall + 3))));
  const at: [Surface, number, number][] = [];
  let x = 0;
  let y = tall;
  for (const a of all) {
    if (x + a.w > wide) {
      x = 0;
      y += tall + 3;
    }
    at.push([a, x, y - a.h]);
    x += a.w + 2;
  }
  const s = new Surface(wide, y);
  for (const [a, i, j] of at) s.blit(a, i, j);
  return [{ art: s, secs: 1 }];
}

function shoot(ids: readonly string[]): Still[] {
  const thing = thingOf(ids[0]!);
  const whole = WHOLE[thing];
  if (whole) {
    try {
      return whole();
    } catch {
      // One of its parts has gone or has another name now.
    }
  }
  if (thing.startsWith('Lettering/')) return specimen(ids);
  if (acts(thing)) return acting(ids);
  const by = sets(ids);
  const scene = SCENES[thing]?.filter(([name]) => by.has(name));
  if (scene?.length) return scene.flatMap(([name, secs]) => hold(by.get(name)!, secs));
  const loops = [...by.values()].filter((set) => set.length > 1 && /\d$/.test(set[0]!));
  if (loops.length) return loops.flatMap((set) => hold(set, 0.8));
  return moved(ids[0]!) ?? hold(ids.slice(0, 1), 1);
}

/** The same pictures in one frame that is just big enough for them all, so that nothing jumps about. */
function framed(film: Still[]): Still[] {
  const w = Math.max(...film.map((f) => f.art.w));
  const h = Math.max(...film.map((f) => f.art.h));
  const all = film.map((f) => {
    if (f.art.w === w && f.art.h === h && !f.art.ox && !f.art.oy) return f.art;
    const s = new Surface(w, h);
    // Lined up by the middle of the bottom edge, like everything else.
    const dx = Math.round((w - f.art.w) / 2);
    for (let y = 0; y < f.art.h; y++) for (let x = 0; x < f.art.w; x++) s.data[(y + h - f.art.h) * w + x + dx] = f.art.data[y * f.art.w + x]!;
    return s;
  });
  let [x0, y0, x1, y1] = [w, h, 0, 0];
  for (const a of all) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (a.data[y * w + x] === CLEAR) continue;
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x + 1);
    y1 = Math.max(y1, y + 1);
  }
  if (x1 <= x0) return film;
  return film.map((f, i) => {
    const s = new Surface(x1 - x0, y1 - y0);
    s.blit(all[i]!, -x0, -y0);
    return { art: s, secs: f.secs };
  });
}

/** A sprite as it moves in the game, from all its poses. One picture if it keeps still. */
export const reel = (ids: readonly string[]): Still[] => framed(shoot(ids));

/** Which picture is showing after `t` seconds of going round and round. */
export function showing(film: readonly Still[], t: number): number {
  let left = t % film.reduce((n, f) => n + f.secs, 0);
  for (let i = 0; i < film.length; i++) {
    left -= film[i]!.secs;
    if (left < 0) return i;
  }
  return film.length - 1;
}

/** One pose as the game uses it: stood on, repeated, among its neighbours, or moving. */
export function inUse(id: string, ids: readonly string[]): Still[] {
  const a = pic(id);
  const thing = thingOf(id);
  const pose = poseOf(id);
  const [category] = id.split('/');
  const sizes = [0, 6, 0, -6];
  if (thing === 'The egg/Legs') {
    return framed(pose.startsWith('Running') ? strides('run', 1) : pose.startsWith('Falling') ? strides('fall', 1)
      : [egg(pose === 'Splat' ? splat : { legs: pose === 'Jumping' ? 'rise' : pose === 'Holding on' ? 'grip' : 'stand' }, 1)]);
  }
  if (thing === 'The egg/Eyes') return framed([egg({ eyes: pose.toLowerCase() as EggPose['eyes'] }, 1)]);
  if (thing === 'The egg/Crack') return framed([egg({ cracks: ids.indexOf(id) + 1 }, 1)]);
  if (id === 'Birds in flight/Stork/Sling') return framed(Array.from({ length: 12 }, (_, i) => ({ art: drawStork((i / 12) * Math.PI * 2, true), secs: 1 / 12 })));
  if (id in LEDGES) {
    // Somebody standing on it, at a few of the widths it might have to be.
    const [base, below] = LEDGES[id as LedgeId];
    return sizes.map((more) => {
      const s = new Surface(a.w + 10, a.h + 22);
      const front = new Surface(s.w, s.h);
      const y = s.h - below;
      const cloud = id.startsWith('The sky/Cloud/');
      ledge(s, id as LedgeId, (s.w - base - more) / 2, y, base + more, false, front, cloud ? 1 : 9);
      s.blit(drawEgg(restPose()), s.w / 2 - EGG_X - 1, y - EGG_Y - 1);
      if (cloud || /\/Branch\//.test(id)) s.blit(front, 0, 0);
      return { art: s, secs: 1 };
    });
  }
  if (id in SPANS) {
    const [base, below] = SPANS[id as SpanId];
    return sizes.map((more) => {
      const w = base + more * Math.max(1, Math.round(base / 50));
      const s = new Surface(a.w + 24, a.h + 4);
      ledge(s, id as SpanId, (s.w - w) / 2, s.h - 2 - below, w);
      return { art: s, secs: 1 };
    });
  }
  if (id in REPEATS) {
    const way = REPEATS[id as RepeatId];
    const times = (n: number): number => n * Math.max(2, Math.ceil(48 / n));
    const s = new Surface(way === 'up' ? a.w : times(a.w), way === 'across' ? a.h : times(a.h));
    fill(s, id as RepeatId, 0, 0, s.w, s.h);
    return [{ art: s, secs: 1 }];
  }
  if (id in BOXES) {
    return [[64, 38], [46, 26], [30, 18]].map(([w, h]) => {
      const s = new Surface(66, 40);
      box(s, id as BoxId, (66 - w!) / 2, 1, w!, h!);
      return { art: s, secs: 1 };
    });
  }
  if (category === 'Lettering') {
    // Among its neighbours, spaced as they are in the game.
    const from = Math.max(0, Math.min(ids.length - 7, ids.indexOf(id) - 3));
    const near = ids.slice(from, from + 7).map(pic);
    const s = new Surface(near.reduce((n, b) => n + b.w + 1, -1), Math.max(...near.map((b) => b.h)));
    let x = 0;
    for (const b of near) {
      s.blit(b, x, s.h - b.h);
      x += b.w + 1;
    }
    return [{ art: s, secs: 1 }];
  }
  // Its own frames if it has any, and the whole sprite moving if this is part of that.
  const kin = ids.filter((other) => stem(poseOf(other)) === stem(pose));
  if (kin.length > 1 && /\d$/.test(pose)) return framed(hold(kin, 0.1));
  if (WHOLE[thing] || (acts(thing) && ids.length > 1) || SCENES[thing]?.some(([name]) => name === stem(pose))) return reel(ids);
  return framed(moved(id) ?? [{ art: a, secs: 1 }]);
}
