/** What gets said when. The words themselves are in `text.ts`. */
import type { Refusal } from './board.ts';
import { TEXT } from './text.ts';

export type Device = 'keys' | 'touch' | 'pad';
export type TextId = keyof typeof TEXT;
type Lists = { [K in TextId]: (typeof TEXT)[K] extends `\n${string}` ? K : never }[TextId];
type Values = Record<string, string | number>;

/** The wording in use. The text editor writes its edits over this, so that it can show them in the game's own boxes. */
export const wording: Record<string, string> = { ...TEXT };
/** Hears which texts are asked for and what is filled in, so that the text editor knows where each one turns up. */
export const audience: { hear: ((id: TextId, said: string, values: Values) => void) | null } = { hear: null };

const filled = (id: TextId, text: string, values: Values): string => {
  const said = text.replace(/\{([^{}]*)\}/g, (_, name: string) => String(values[name] ?? ''));
  audience.hear?.(id, said, values);
  return said;
};

/** One text, with its {things in braces} filled in. */
export const say = (id: Exclude<TextId, Lists>, values: Values = {}): string => filled(id, wording[id]!, values);
/** Every line of a list. */
export const lines = (id: Lists, values: Values = {}): string[] => filled(id, wording[id]!, values).split('\n').filter((l) => l.trim());

const WITH = { keys: 'On a keyboard', touch: 'On a phone', pad: 'With a gamepad', click: 'Before the page is clicked' } as const;

export const pressStart = (device: Device | 'click'): string => say(`The first screen/Start/${WITH[device]}`);
/** At the bottom of the screen while the owl talks. `click` is for when the page cannot hear the keys. */
export const turnPage = (device: Device | 'click'): string => say(`The owl/Turning the page/${WITH[device]}`);

const NAMES = ['First', 'Second', 'Third'] as const;
export const climbName = (section: number): string => say(`The names of the climbs/${NAMES[section]!} climb`);

export const introLines = (device: Device): string[] => lines('The owl/First meeting', { 'how to play': say(`The owl/How to play/${WITH[device]}`) });

export const storkLines = (rides: number): string[] =>
  lines('The stork/Welcome home', { 'how many rides': say(`The stork/How many rides/${rides === 0 ? 'None' : rides === 1 ? 'One' : 'More'}`, { rides }) });

export function rideLine(n: number, better: boolean): string {
  if (n > 1 && better) return say('The stork/Out of time, but higher');
  const all = lines('The stork/Out of time');
  return all[(n - 1) % all.length]!;
}

/** Said by whoever is on the ground when the stork drops you off. */
export const againLines = (section: number): string[] => lines((['The owl/Back at the bottom', 'The mayor/Back at the bottom', 'The rooster/Back at the bottom'] as const)[section]!);

/** "2 falls". */
export const count = (what: 'Falls' | 'Stork rides', number: number): string => say(`Adding your name/${what}/${number === 1 ? 'One' : 'None or several'}`, { number });

/** Why a name or a climb was not written down. */
export const refused = (why: Refusal): string => say(({
  empty: 'Adding your name/Refused/Nothing typed',
  rude: 'Adding your name/Refused/Rude',
  unlikely: 'Adding your name/Refused/Too good to be true',
  busy: 'The leaderboard/Too many people',
  away: 'The leaderboard/Not working',
} as const)[why]);
