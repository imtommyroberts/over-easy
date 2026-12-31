/** Reads and rewrites `src/game/level/layout.ts` as text, leaving everything it does not change alone. */
import { isThing, readClimb, writeClimb, writeThing } from '../game/level/things.ts';
import type { Line, Thing } from '../game/level/things.ts';

/** The body of one climb, just as it is in the file, or null if it is not there. */
export function climbIn(file: string, key: string): string | null {
  const at = find(file, key);
  return at && file.slice(at.from, at.to);
}

function find(file: string, key: string): { from: number; to: number } | null {
  const head = `\n  ${key}: \``;
  const at = file.indexOf(head);
  if (at < 0) return null;
  const from = at + head.length;
  const to = file.indexOf('`', from);
  return to < 0 ? null : { from, to };
}

export function replaceClimb(file: string, key: string, body: string): string {
  // It goes inside a string in a file of code, so nothing may end that string early.
  if (/[`\\]|\$\{/.test(body)) throw new Error('That climb has letters in it that cannot be saved.');
  const at = find(file, key);
  if (!at) throw new Error(`The ${key} climb is not in the file any more`);
  return file.slice(0, at.from) + body + file.slice(at.to);
}

const COURSE = /^export const COURSE = (\d+);$/m;

/** Which leaderboard times on these climbs go to. */
export function courseIn(file: string): number {
  const m = COURSE.exec(file);
  if (!m) throw new Error('The file no longer says which leaderboard it is for');
  return Number(m[1]);
}
export const replaceCourse = (file: string, course: number): string => file.replace(COURSE, `export const COURSE = ${course};`);

/** The birds with something to say, in the order they are listed. */
export const birdsIn = (lines: readonly Line[]): Thing[] => lines.filter(isThing).filter((t) => t.look === 'bird');

/**
 * What the birds say can be changed in the text editor while their climb is being rearranged in the level editor.
 * If words are the only difference between `was` and `now`, this gives `mine` the new words, except where it has
 * its own. Otherwise it gives null. With `all`, it also gives null if any of the new words found no bird to say them.
 */
export function carryWords(was: string, now: string, mine: string, climb: number, all = false): string | null {
  const [a, b, c] = [was, now, mine].map((text) => readClimb(text, climb)) as [Line[], Line[], Line[]];
  if (a.length !== b.length) return null;
  const changed = new Map<string, string>();
  for (const [i, old] of a.entries()) {
    const next = b[i]!;
    if (isThing(old) && isThing(next) && old.look === 'bird' && next.look === 'bird') {
      if (writeThing({ ...old, s: { ...old.s, say: '' } }) !== writeThing({ ...next, s: { ...next.s, say: '' } })) return null;
      if (old.s.say !== next.s.say) changed.set(old.s.say!, next.s.say!);
    } else if ((isThing(old) ? writeThing(old) : old) !== (isThing(next) ? writeThing(next) : next)) return null;
  }
  const birds = birdsIn(c);
  if (all && [...changed.keys()].some((old) => !birds.some((bird) => bird.s.say === old))) return null;
  for (const bird of birds) bird.s.say = changed.get(bird.s.say!) ?? bird.s.say!;
  return writeClimb(c);
}
