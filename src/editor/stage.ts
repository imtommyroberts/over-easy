/**
 * Shows any text the way the game does, by having the game's own code draw it on the narrowest screen there is,
 * and listens for what does not fit. Where a text turns up is found out by watching which ones the code asks for.
 */
import { checkName, NAME_LENGTH, tidyName } from '../../leaderboard/names.ts';
import { MIN_W } from '../engine/display.ts';
import { SKY } from '../engine/palette.ts';
import { Surface } from '../engine/surface.ts';
import { art, enlarged, row, stand } from '../game/art/art.ts';
import type { SpriteId } from '../game/art/art.ts';
import { drawSparrow, drawStork, HATS, STORK_X, STORK_Y } from '../game/art/birds.ts';
import type { Hat } from '../game/art/birds.ts';
import { critic, drawable } from '../game/art/font.ts';
import type { Tight } from '../game/art/font.ts';
import type { Refusal } from '../game/board.ts';
import { Finale } from '../game/finale.ts';
import { drawAreaName, drawClock, drawNote, drawPause, drawPrompt, drawStart } from '../game/hud.ts';
import { LONGEST, plain } from '../game/level/things.ts';
import { audience, introLines, lines, say, storkLines, turnPage, wording } from '../game/script.ts';
import type { Device, TextId } from '../game/script.ts';
import { BUBBLE, bubble } from '../game/talk.ts';
import { linesOf } from './textfile.ts';

const WIDE = MIN_W;

export interface Shot {
  /** Whose colours it is in. */
  climb: number;
  tall: number;
  /** The text this was set up for, if it is for one in particular. */
  of?: TextId;
  /** `n` picks a line, if the text is a list. */
  draw(s: Surface, n: number): void;
}

// ---------------------------------------------------------------- somebody talking

/** Who is speaking, drawn standing on the ground at `x`. Gives back how far above it the beak is. */
type Actor = (s: Surface, x: number, ground: number) => number;
const standing = (id: SpriteId, beak = 24): Actor => (s, x, ground) => {
  stand(s, id, x, ground);
  return beak;
};
const sparrow = (hat = 'none'): Actor => (s, x, ground) => {
  drawSparrow(s, x, ground, 1, hat in HATS ? hat as Hat : null);
  return 12;
};
const flyingStork: Actor = (s, x, ground) => {
  s.blit(drawStork(1.2, true), x - STORK_X, ground - 20 - STORK_Y);
  return 30;
};

const BEHIND: readonly (readonly [SpriteId, number, number])[][] = [
  [['The woods/Distant tree/Leafy', 196, 8], ['The woods/Distant tree/Slim', 120, 4], ['The woods/Distant tree/Stout', 20, 10]],
  [['The town/Moon/Full', 176, -40], ['The town/Distant house/Narrow', 92, 10], ['The town/Distant house/Medium', 128, 24], ['The town/Distant house/Wide', 212, 14]],
  [['The sky/Distant cloud/Large', 178, -34], ['The sky/Distant cloud/Small', 64, -62], ['The sky/Distant cloud/Medium', 40, -8]],
];
/** What there is to stand on, and how far down it goes. */
const GROUND: readonly (readonly [Parameters<typeof row>[1], number])[][] = [
  [['The woods/Forest floor/Repeats sideways', 120], ['The woods/Grass/Behind', 0]], [['The town/Boardwalk/Repeats sideways', 18]], [['The sky/Cloud floor/Repeats sideways', 44]],
];

function scenery(s: Surface, climb: number, ground: number): void {
  for (const [id, x, below] of BEHIND[climb]!) stand(s, id, x, ground + below);
  for (const [id, below] of GROUND[climb]!) row(s, id, 0, s.w, ground + below);
}

const SPEECH_TALL = 128;
function speech(s: Surface, climb: number, who: Actor, text: string, width: number, ground = SPEECH_TALL - 20): void {
  scenery(s, climb, ground);
  const x = 60;
  const beak = who(s, x, ground);
  bubble(s, text, 999, x, ground - beak, s.w, s.h, 1, false, width);
}

const talk = (of: TextId, climb: number, who: Actor, said: () => string[], width = BUBBLE.talk): Shot => ({
  climb, tall: SPEECH_TALL, of, draw: (s, n) => speech(s, climb, who, said()[n] ?? '', width),
});

// ---------------------------------------------------------------- everything else

const still = { x: 0, jump: false, pressed: false };
const never = new Promise<Refusal>(() => {});
/** The card at the end, on one of its pages. */
const card = (device: Device, set: (f: Finale, n: number) => void, more: { falls?: number; rides?: number; of?: TextId; alone?: boolean } = {}): Shot => ({
  climb: 2, tall: 122, ...(more.of && { of: more.of }),
  draw: (s, n) => {
    const climb = { seconds: 754, falls: more.falls ?? 88, rides: more.rides ?? 12, parts: [{ seconds: 754, jumps: 1204 }] };
    const f = new Finale(climb, 698, more.alone ? null : { name: '', look: () => never, add: () => never }, () => {}, () => {});
    f.update(2, still);
    set(f, n);
    f.draw(s, s.w, 100, device, 0);
  },
});
const page = (name: Finale['page'], problem: Refusal | null = null) => (f: Finale): void => void Object.assign(f, { page: name, problem });
const start = (device: Device | 'click', climb: number | null, best = 0): Shot => ({
  climb: 2, tall: 156,
  draw: (s) => {
    stand(s, 'Interface/Title/Logo', s.w / 2, 106);
    drawStart(s, s.w, s.h, device, climb, best, 0);
  },
});
const DEVICES = ['keys', 'touch', 'pad'] as const;
const inPassing = (s: Surface, n: number): void => {
  scenery(s, 0, s.h - 10);
  const bird = art('Birds/Sparrow/Idle 1');
  enlarged(s, bird, 24 - bird.w, s.h - 6 - bird.h * 2, 2);
  bubble(s, lines('Birds in passing/Sparrow, after a long fall')[n] ?? '', 999, 34, s.h - 28, s.w, s.h, 1, false, BUBBLE.heckle);
};

/** Each text is shown in the first of these that it turns up in, and has to fit in all of them. */
const SHOTS: readonly Shot[] = [
  talk('The owl/First meeting', 0, standing('Birds/Owl/Talking'), () => introLines('keys')),
  ...(['The owl/How to play/On a keyboard', 'The owl/How to play/On a phone', 'The owl/How to play/With a gamepad'] as const).map((id) => talk(id, 0, standing('Birds/Owl/Talking'), () => [say(id)])),
  ...([...DEVICES, 'click'] as const).map((d): Shot => ({
    climb: 0, tall: 156,
    draw: (s) => {
      speech(s, 0, standing('Birds/Owl/Talking'), introLines('keys')[0] ?? '', BUBBLE.talk, 108);
      drawPrompt(s, s.w, s.h, turnPage(d), false);
    },
  })),
  talk('The owl/Meeting again', 0, standing('Birds/Owl/Talking'), () => lines('The owl/Meeting again')),
  talk('The owl/Back at the bottom', 0, standing('Birds/Owl/Talking'), () => lines('The owl/Back at the bottom'), BUBBLE.bark),
  talk('The mayor/Welcome', 1, standing('Birds/Mayor/Talking'), () => lines('The mayor/Welcome')),
  talk('The mayor/Back at the bottom', 1, standing('Birds/Mayor/Talking'), () => lines('The mayor/Back at the bottom'), BUBBLE.bark),
  talk('The rooster/Before crowing', 1, standing('Birds/Rooster/Talking'), () => lines('The rooster/Before crowing')),
  talk('The rooster/After crowing', 2, standing('Birds/Rooster/Talking'), () => lines('The rooster/After crowing')),
  talk('The rooster/Back at the bottom', 2, standing('Birds/Rooster/Talking'), () => lines('The rooster/Back at the bottom'), BUBBLE.bark),
  talk('The stork/Out of time', 0, flyingStork, () => lines('The stork/Out of time'), BUBBLE.bark),
  talk('The stork/Out of time, but higher', 1, flyingStork, () => [say('The stork/Out of time, but higher')], BUBBLE.bark),
  talk('The stork/Welcome home', 2, standing('Birds/Stork/Talking', 30), () => storkLines(0)),
  ...([['None', 0], ['One', 1], ['More', 12]] as const).map(([which, rides]) => talk(`The stork/How many rides/${which}`, 2, standing('Birds/Stork/Talking', 30), () => [say(`The stork/How many rides/${which}`, { rides })])),
  { climb: 0, tall: SPEECH_TALL, of: 'Birds in passing/Sparrow, after a long fall', draw: inPassing },
  talk('Birds in passing/Sparrow in the balloon', 2, sparrow('cap'), () => [say('Birds in passing/Sparrow in the balloon')], BUBBLE.bark),
  ...[0, 1, 2].map((i): Shot => ({ climb: i, tall: 100, draw: (s) => {
    scenery(s, i, 84);
    drawAreaName(s, s.w, i, 2);
  } })),
  start('touch', null), start('pad', null), start('click', null), start('keys', null),
  start('touch', 0), start('pad', 1), start('keys', 2), start('keys', null, 698),
  { climb: 1, tall: 140, draw: (s) => drawPause(s, s.w, s.h, 'keys') },
  { climb: 1, tall: 90, draw: (s) => drawPause(s, s.w, s.h, 'touch') },
  ...(['Music/On', 'Music/Off', 'Game sounds/On', 'Game sounds/Off'] as const).map((which): Shot => ({ climb: 0, tall: 60, draw: (s) => {
    drawClock(s, s.w, 154, true, 0);
    drawNote(s, s.w, say(`Notes in the corner/${which}`));
  } })),
  ...DEVICES.map((d) => card(d, page('stats'))),
  ...(['keys', 'pad'] as const).map((d) => card(d, page('stats'), { alone: true })),
  card('keys', page('name')), card('keys', page('name'), { falls: 1, rides: 1 }), card('touch', page('name')),
  ...(['empty', 'rude', 'unlikely', 'busy', 'away'] as const).map((why) => card('keys', page('name', why))),
  card('keys', (f) => void Object.assign(f, { page: 'name', busy: true })),
  card('pad', (f, n) => {
    f.page = 'name';
    f.type(lines('Adding your name/Suggested names')[n] ?? '');
  }, { of: 'Adding your name/Suggested names' }),
  card('keys', page('board')),
  card('keys', (f) => void Object.assign(f, { page: 'board', standings: { top: [], you: null } })),
  card('keys', (f) => void Object.assign(f, { page: 'board', standings: { top: lines('Adding your name/Suggested names').slice(0, 4).map((name, i) => ({ rank: i + 1, name, ms: 698_000 + i * 31_000, jumps: 1071 + i * 133, you: i === 1 })), you: null } })),
  ...(['busy', 'away'] as const).map((why) => card('keys', page('board', why))),
];

// ---------------------------------------------------------------- watching

interface Heard {
  id: TextId;
  said: string;
  values: Record<string, string | number>;
}

function shoot(shot: Shot, n: number): { picture: Surface; heard: Heard[]; tight: Tight[] } {
  const picture = new Surface(WIDE, shot.tall, SKY);
  const heard: Heard[] = [];
  const tight: Tight[] = [];
  audience.hear = (id, said, values) => void heard.push({ id, said, values });
  critic.hear = (t) => void tight.push(t);
  try {
    shot.draw(picture, n);
  } finally {
    audience.hear = null;
    critic.hear = null;
  }
  return { picture, heard, tight };
}

const uses = new Map<string, Shot[]>();
const blanks = new Map<string, Record<string, string | number>>();
for (const shot of SHOTS) for (const { id, values } of shoot(shot, 0).heard) {
  if (!uses.get(id)?.includes(shot)) uses.set(id, [...(uses.get(id) ?? []), shot]);
  blanks.set(id, { ...blanks.get(id), ...values });
}
for (const [id, shots] of uses) shots.sort((a, b) => Number(b.of === id) - Number(a.of === id));

/** Try out a new wording, or go back to an old one. */
export const rehearse = (id: string, text: string): void => void (wording[id] = text);

/** What the game fills in here, with an example of each. */
export const filledIn = (id: string): Record<string, string | number> => blanks.get(id) ?? {};

/** What a bird in a climb says is not in the list of texts, so it brings its own. */
export interface Local {
  climb: number;
  hat: string;
}
const remark = (b: Local, text: string): Shot => ({ climb: b.climb, tall: SPEECH_TALL, draw: (s) => speech(s, b.climb, sparrow(b.hat), text, BUBBLE.bark) });

const shotsOf = (id: string, text: string, bird?: Local): readonly Shot[] => (bird ? [remark(bird, text)] : uses.get(id) ?? []);

/** Line `n` of a text as players see it, or null if it is not part of the picture. */
export function picture(id: string, text: string, n: number, bird?: Local): { picture: Surface; climb: number } | null {
  const [shot] = shotsOf(id, text, bird);
  return shot ? { picture: shoot(shot, n).picture, climb: shot.climb } : null;
}

// ---------------------------------------------------------------- finding fault

/** Read out, or on the browser tab, where any letter will do. */
const unseen = (id: string): boolean => id.startsWith('Around the game/');
const listed = (all: readonly string[]): string => (all.length < 2 ? all.join('') : `${all.slice(0, -1).join(', ')} and ${all.at(-1)!}`);
const plural = (n: number, one: string): string => `${n} ${one}${n === 1 ? '' : 's'}`;

function tooBig(t: Tight, own: boolean): string {
  if (t.unit === 'lines') return `Too long: it takes ${t.size} lines, and a bubble has room for ${t.room}.`;
  const letters = plural(Math.max(1, Math.ceil((t.size - t.room) / (t.size / t.text.length))), 'letter');
  return own ? `Too wide for its place by about ${letters}.` : `Too wide by about ${letters}, together with what is around it.`;
}

/** What is wrong with each line of a text, if anything. Expects it to have been rehearsed. */
export function faults(id: string, text: string, bird?: Local): string[] {
  const all = linesOf(text);
  const known = Object.keys(filledIn(id));
  return all.map((line, n) => {
    if (!line.trim()) return all.length > 1 ? 'Write something here, or remove the line.' : 'This cannot be empty.';
    const names = [...line.matchAll(/\{([^{}]*)\}/g)].map((m) => m[1]!);
    const lost = names.filter((name) => !known.includes(name));
    if (lost.length) return `The game has nothing to fill in for {${lost[0]}}.${known.length ? ` It knows ${listed(known.map((k) => `{${k}}`))}.` : ''}`;
    const letters = [...new Set(line.replace(/\{[^{}]*\}/g, ''))];
    const strange = letters.filter((ch) => (unseen(id) ? /[`\\{}]/.test(ch) : !drawable(ch)));
    if (strange.length) return unseen(id) ? `This cannot have ${listed(strange)} in it.` : `The game has no letter for ${listed(strange)}, so players would see a question mark.`;
    // These have to fit on one line of the level file, between two of these.
    if (bird && letters.some((ch) => !plain(ch))) return `The birds in the climbs cannot use ${listed(letters.filter((ch) => !plain(ch)))}.`;
    if (bird && line.length > LONGEST) return `Too long by ${plural(line.length - LONGEST, 'letter')}. The birds in the climbs can say ${LONGEST}.`;
    if (id === 'Adding your name/Suggested names') {
      if (line.length > NAME_LENGTH) return `Too long by ${plural(line.length - NAME_LENGTH, 'letter')}. Names can have ${NAME_LENGTH}.`;
      if (tidyName(line) !== line || 'problem' in checkName(line)) return 'The leaderboard would not accept this name.';
    }
    for (const shot of shotsOf(id, text, bird)) {
      if (shot.of !== id && n > 0) continue;
      const { heard, tight } = shoot(shot, n);
      const said = bird ? line : linesOf(heard.find((h) => h.id === id)?.said ?? '')[n] ?? '';
      for (const t of tight) {
        if (t.text === said) return tooBig(t, true);
        // Side by side with others, or filled in as part of something longer.
        if (t.text.split('  ').includes(said) || heard.some((h) => linesOf(h.said).includes(t.text) && Object.values(h.values).includes(said))) return tooBig(t, false);
      }
    }
    return '';
  });
}

/** Every text that has a picture, for the test that none has been left out. */
export const pictured = (id: string): boolean => uses.has(id) || unseen(id);
