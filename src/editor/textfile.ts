/** Reads and rewrites `src/game/text.ts` as text, leaving everything it does not change alone. */

export interface Written {
  id: string;
  /** As it is in the file: a list starts and ends with a new line. */
  text: string;
  /** The comment above it, if there is one. */
  note: string;
}

const ENTRY = /^(?: {2}\/\/ (.*)\n)? {2}'([^'\n]+)': `([^`]*)`,$/gm;

export const readTexts = (file: string): Written[] => [...file.matchAll(ENTRY)].map((m) => ({ id: m[2]!, text: m[3]!, note: m[1] ?? '' }));

export const isList = (text: string): boolean => text.startsWith('\n');
export const linesOf = (text: string): string[] => (isList(text) ? text.slice(1, -1).split('\n') : [text]);
/** Put lines back in the shape `like` had. */
export const joined = (lines: readonly string[], like: string): string => (isList(like) ? `\n${lines.join('\n')}\n` : lines.join(' '));

/** The same file with one text changed. */
export function replaceText(file: string, id: string, text: string): string {
  // It goes inside a string in a file of code, so nothing may end that string early.
  if (/[`\\]|\$\{/.test(text)) throw new Error(`"${id}" has something in it that cannot be saved.`);
  const head = `\n  '${id}': \``;
  const at = file.indexOf(head);
  if (at < 0) throw new Error(`"${id}" is not in the game any more.`);
  const from = at + head.length;
  const to = file.indexOf('`', from);
  const was = file.slice(from, to);
  if (isList(was) !== isList(text) || (isList(was) ? !text.endsWith('\n') : text.includes('\n'))) throw new Error(`"${id}" has the wrong shape.`);
  return file.slice(0, from) + text + file.slice(to);
}
