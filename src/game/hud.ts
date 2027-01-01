import { clamp, easeOut, lerp } from '../engine/math.ts';
import { BLACK, LINE, PAPER, RED, WHITE } from '../engine/palette.ts';
import type { Surface } from '../engine/surface.ts';
import { art, box, fill, part, stand } from './art/art.ts';
import { drawText, measure, textWidth } from './art/font.ts';
import type { Level } from './level/types.ts';
import { climbName, pressStart, say } from './script.ts';
import type { Device } from './script.ts';
import type { Muted } from './sound.ts';
import { SECTION_SECONDS } from './tuning.ts';

export const clockText = (seconds: number): string => {
  const s = Math.ceil(seconds - 1e-6);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/** Three minutes, counting down. Turns red for the last thirty seconds. */
export function drawClock(s: Surface, viewW: number, seconds: number, running: boolean, t: number): void {
  const low = seconds <= 30;
  const beat = running && low ? Math.max(0, 1 - (1 - (seconds % 1)) * 4) : 0;
  const cx = Math.round(viewW / 2);
  const y = 6 + (beat > 0.5 ? 1 : 0);
  const c = low ? RED : WHITE;
  box(s, 'Interface/Box/Dark', cx - 25, y - 1, 50, 28);
  // Blinks until you set off.
  if (running || t % 1 > 0.35 || seconds < SECTION_SECONDS) drawText(s, clockText(seconds), cx, y + 3, c, { scale: 2, align: 'center' });
  const used = art('Interface/Time bar/Used up');
  const left = low ? 'Interface/Time bar/Nearly gone' : 'Interface/Time bar/Left';
  s.blit(used, cx - used.w / 2, y + 23 - used.h);
  part(s, left, cx - art(left).w / 2, y + 23 - art(left).h, Math.round((art(left).w * clamp(seconds, 0, SECTION_SECONDS)) / SECTION_SECONDS), art(left).h);
}

/** How far up you are, as three stacked climbs and one small bird. */
export function drawRail(s: Surface, viewW: number, viewH: number, level: Level, eggY: number, section: number): void {
  const x = Math.round(viewW) - 11;
  const seg = 34;
  const gap = 4;
  const total = seg * 3 + gap * 2;
  const bottom = Math.round(viewH / 2 + total / 2);
  level.sections.forEach((sec, i) => {
    const y = bottom - i * (seg + gap) - seg;
    const u = clamp((sec.floor - eggY) / (sec.floor - sec.top), 0, 1);
    stand(s, 'Interface/Height bar/To climb', x + 1, y + seg + 1);
    const done = i < section ? 1 : i === section ? u : 0;
    const h = Math.round(seg * done);
    const full = art('Interface/Height bar/Climbed');
    part(s, 'Interface/Height bar/Climbed', x + 1 - full.w / 2, y + seg - full.h, full.w, h);
    if (i === section) {
      const my = Math.round(lerp(y + seg, y, u));
      stand(s, 'Interface/Height marker/Bird', x + 1, my + 3);
    }
  });
}

export function drawAreaName(s: Surface, viewW: number, index: number, age: number): void {
  const life = 3;
  if (age > life) return;
  const name = climbName(index);
  const cx = Math.round(viewW / 2);
  const w = textWidth(name, 2);
  const open = Math.min(easeOut(clamp(age / 0.25, 0, 1)), clamp((life - age) / 0.15, 0, 1));
  const half = Math.round((w / 2 + 9) * open);
  if (half < 4) return;
  const y = 38;
  box(s, 'Interface/Box/Dark', cx - half - 1, y - 1, half * 2 + 2, 36);
  if (open < 1) return;
  measure(name, w, viewW - 26);
  drawText(s, say('The names of the climbs/Above the name', { number: index + 1 }), cx, y + 4, WHITE, { align: 'center', room: w + 12 });
  drawText(s, name.slice(0, Math.floor((age - 0.25) * 32)), cx - w / 2, y + 14, WHITE, { scale: 2 });
}

const ICONS = {
  pause: art('Interface/Buttons/Pause'),
  resume: art('Interface/Buttons/Resume'),
  music: art('Interface/Buttons/Music on'),
  noMusic: art('Interface/Buttons/Music off'),
  sounds: art('Interface/Buttons/Sound on'),
  noSounds: art('Interface/Buttons/Sound off'),
};

export type CornerButton = 'pause' | keyof Muted;

/** Size of a corner button, how far it sits from the edge, and the reach of each one's tap area. */
const BUTTON = 20;
const INSET = 7;
const REACH = 29;

/** Which top-right button a point in the view lands on. The areas are bigger than the pictures, for thumbs. */
export function cornerButtonAt(viewW: number, x: number, y: number, canPause: boolean): CornerButton | null {
  const slot = Math.floor((viewW - x) / REACH);
  if (y > REACH + 3) return null;
  return slot <= 0 ? 'sounds' : slot === 1 ? 'music' : slot === 2 && canPause ? 'pause' : null;
}

/** Sounds in the corner, then music, then pause, which is only there while there is a climb to pause. */
export function drawCornerButtons(s: Surface, viewW: number, canPause: boolean, paused: boolean, muted: Muted): void {
  const button = (slot: number, icon: Surface): void => {
    const x = Math.round(viewW) - INSET - BUTTON - slot * (BUTTON + 6);
    box(s, 'Interface/Box/Dark', x - 1, INSET - 2, BUTTON + 2, BUTTON + 2);
    s.blit(icon, x + (BUTTON - icon.w) / 2, INSET - 1 + (BUTTON - icon.h) / 2);
  };
  button(0, muted.sounds ? ICONS.noSounds : ICONS.sounds);
  button(1, muted.music ? ICONS.noMusic : ICONS.music);
  if (canPause) button(2, paused ? ICONS.resume : ICONS.pause);
}

/** Left of this many pixels runs left; from here to the middle of the screen runs right. */
export const THUMB_SPLIT = 47;

/** Two arrows and a jump button. The areas that respond are far bigger than the pictures. */
export function drawThumbs(s: Surface, viewW: number, viewH: number, down: { left: boolean; right: boolean; jump: boolean }): void {
  const y = Math.round(viewH) - 44;
  const button = (x: number, on: boolean, glyph: string): void => {
    stand(s, on ? 'Interface/Thumb button/Held down' : 'Interface/Thumb button/Up', x + 17, y + 33);
    drawText(s, glyph, x + 17, y + 9, on ? BLACK : WHITE, { scale: 2, align: 'center' });
  };
  button(10, down.left, '\u2190');
  button(50, down.right, '\u2192');
  button(Math.round(viewW) - 46, down.jump, '\u2191');
}

/** What to press, along the bottom, or just above the thumb buttons when those are out. */
export function drawPrompt(s: Surface, viewW: number, viewH: number, text: string, thumbs: boolean): void {
  const w = textWidth(text) + 16;
  const cx = Math.round(viewW / 2);
  const y = Math.round(viewH) - (thumbs ? 62 : 27);
  box(s, 'Interface/Box/Dark', Math.round(cx - w / 2), y, w, 15);
  drawText(s, text, cx, y + 4, WHITE, { align: 'center', room: viewW - 24 });
}

/** Under the logo. `climb` is the one to carry on with, if there is one, and `best` is the best time, or 0. */
export function drawStart(s: Surface, viewW: number, viewH: number, device: Device | 'click', climb: number | null, best: number, t: number): void {
  const base = Math.round(viewH - 34);
  const line = (text: string, y: number): void => drawText(s, text, viewW / 2, y, LINE, { align: 'center', edge: PAPER, room: viewW - 8 });
  if (t % 1.1 < 0.75) line(pressStart(device), base);
  if (climb !== null) {
    line(say('The first screen/Carry on', { climb: climbName(climb) }), base + 11);
    line(say(device === 'touch' ? 'The first screen/Start over/On a phone' : 'The first screen/Start over/With keys'), base + 22);
  } else if (best > 0) line(say('The first screen/Best time', { time: clockText(best) }), base + 14);
}

/** A word in the corner, for things like the sound being switched off. */
export function drawNote(s: Surface, viewW: number, text: string): void {
  drawText(s, text, 10, 9, LINE, { edge: PAPER, room: viewW / 2 - 25 - 14 });
}

export function drawPause(s: Surface, viewW: number, viewH: number, device: Device): void {
  fill(s, 'Interface/Pause/Shade', 0, 0, s.w, s.h);
  const x = Math.round(viewW / 2);
  const rows = device === 'touch'
    ? [[say('Pausing/On a phone/Do this'), say('Pausing/On a phone/To')]] as const
    : (['Carry on', 'Checkpoint', 'Music', 'Game sounds', 'Run', 'Jump'] as const).map((what) => [say(`Pausing/${what}/Key`), say(`Pausing/${what}/What it does`)] as const);
  const tall = 38 + rows.length * 12;
  const y = Math.round((viewH - tall) / 2);
  box(s, 'Interface/Box/Light', x - 88, y - 1, 176, tall + 2);
  drawText(s, say('Pausing/Title'), x, y + 8, BLACK, { scale: 2, align: 'center', room: 160 });
  rows.forEach(([key, what], i) => {
    drawText(s, key, x - 44, y + 32 + i * 12, BLACK, { align: 'right', room: 38 });
    drawText(s, what, x - 34, y + 32 + i * 12, BLACK, { room: 116 });
  });
}
