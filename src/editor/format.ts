/** Reads and rewrites `src/game/art/sprites.ts` as text, leaving everything it does not change alone. */
import { INK } from '../engine/sprite.ts';
import { CLEAR } from '../engine/surface.ts';
import type { Surface } from '../engine/surface.ts';

export interface Entry {
  id: string;
  /** Rows of letters, each ending in a new line. */
  art: string;
  /** The comment above it, if there is one. */
  note: string;
}

const ENTRY = /^(?: {2}\/\/ (.*)\n)? {2}'([^'\n]+)': `\n([^`]*)`,$/gm;

export function readSprites(text: string): Entry[] {
  return [...text.matchAll(ENTRY)].map((m) => ({ id: m[2]!, art: m[3]!, note: m[1] ?? '' }));
}

/** The same file with one picture changed. */
export function replaceSprite(text: string, id: string, art: string): string {
  if (!/^(?:[.#\w]+\n)+$/.test(art) || [...art].some((ch) => ch !== '\n' && !(ch in INK))) throw new Error(`Not a sprite: ${id}`);
  const head = `  '${id}': \`\n`;
  const at = text.indexOf(head);
  if (at < 0) throw new Error(`${id} is not in the file any more`);
  const from = at + head.length;
  return text.slice(0, from) + art + text.slice(text.indexOf('`', from));
}

const LETTER = new Map(Object.entries(INK).filter(([ch]) => ch !== ' ').map(([ch, slot]) => [slot, ch]));

/** A surface as rows of letters. */
export function written(s: Surface): string {
  let out = '';
  for (let y = 0; y < s.h; y++) {
    for (let x = 0; x < s.w; x++) out += LETTER.get(s.data[y * s.w + x]!) ?? LETTER.get(CLEAR)!;
    out += '\n';
  }
  return out;
}
