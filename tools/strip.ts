/** Photograph a climb from the floor up, as the game shows it: node tools/strip.ts out.png section fromHeight [columns] [viewW] [viewH] */
import { photograph, quiet, strip } from './shot.ts';

const [, , path, sec = '0', from = '0', cols = '3', vw = '384', vh = '240'] = process.argv;
const [w, h] = [Number(vw), Number(vh)];
const g = quiet();
const s = g.level.sections[Number(sec)]!;
g.resize(w, h);
strip(path!, Array.from({ length: Number(cols) }, (_, c) => {
  g.startAt(Number(sec), 160, s.floor - Number(from) - c * h);
  return photograph(g, w, h, 2);
}));
