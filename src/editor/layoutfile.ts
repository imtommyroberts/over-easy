/** Reads and rewrites `src/game/level/layout.ts` as text, leaving everything it does not change alone. */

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
