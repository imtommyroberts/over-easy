import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { readTexts } from '../src/editor/textfile.ts';

const FILE = join(import.meta.dirname, '../src/game/text.ts');
const SAFE: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };

/** Fills in the words a page takes from the game, such as {{Around the game/Browser tab}}. */
export function worded(html: string): string {
  if (!html.includes('{{')) return html;
  const texts = new Map(readTexts(readFileSync(FILE, 'utf8')).map((t) => [t.id, t.text]));
  return html.replace(/\{\{(.+?)\}\}/g, (_, id: string) => {
    const text = texts.get(id);
    if (text === undefined) throw new Error(`There is no text called ${id}`);
    return text.replace(/[&<>"]/g, (c) => SAFE[c]!);
  });
}
