/** Draws each section as a plain diagram, for checking spacing: node tools/plan.ts out.png */
import { writePng } from './png.ts';
import { Surface } from '../src/engine/surface.ts';
import { drawText } from '../src/game/art/font.ts';
import { buildLevel } from '../src/game/level/index.ts';

const level = buildLevel();
const COL = 340;
const STRIP = 640;
const strips: { s: number; from: number }[] = [];
const only = process.argv[3] === undefined ? -1 : Number(process.argv[3]);
level.sections.forEach((s, i) => {
  if (only >= 0 && i !== only) return;
  for (let from = 0; from < s.floor - s.top; from += STRIP) strips.push({ s: i, from });
});
const out = new Surface(COL * strips.length, STRIP + 40, 0);
const colour: Record<string, number> = { still: 1, crumble: 2, bounce: 3, rope: 4, mover: 5 };
strips.forEach(({ s, from }, i) => {
  const sec = level.sections[s]!;
  const yBottom = sec.floor - from;
  out.at(i * COL + 10, STRIP + 20 - yBottom);
  for (let h = 0; h <= STRIP; h += 80) {
    out.rect(0, yBottom - h, 320, 1, 7);
    drawText(out, String(from + h), 300, yBottom - h - 9, 7);
  }
  out.rect(-1, yBottom - STRIP, 1, STRIP, 7);
  out.rect(320, yBottom - STRIP, 1, STRIP, 7);
  for (const p of level.plats) {
    if (p.y > yBottom || p.y < yBottom - STRIP || p.look === 'floor' || p.look === 'edge') continue;
    const h = p.solid ? p.h : 3;
    out.rect(Math.max(0, p.x), p.y, Math.min(320, p.x + p.w) - Math.max(0, p.x), h, p.solid ? 6 : colour[p.kind]!);
    drawText(out, String(sec.floor - p.y), p.x, p.y + 4, 1);
  }
});
const pal = [0xff201815, 0xffffffff, 0xff7a9cff, 0xff2ec9ff, 0xffe0c060, 0xff80e080, 0xffa0a0a0, 0xff403530];
writePng(process.argv[2]!, out.w, out.h, Uint32Array.from(out.data, (c) => pal[c] ?? 0));
console.log(out.w, out.h, 'plats', level.plats.length);
