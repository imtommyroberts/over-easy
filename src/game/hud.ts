import { clamp, easeOut, lerp } from '../engine/math.ts';
import { BLACK, WHITE, YOLK } from '../engine/palette.ts';
import type { Surface } from '../engine/surface.ts';
import { art, box, fill, part, stand } from './art/art.ts';
import type { SpriteId } from './art/art.ts';
import { drawText, LINE_HEIGHT, measure, textWidth, wrapText } from './art/font.ts';
import { style } from './art/style.ts';
import type { Level } from './level/types.ts';
import { climbName, pressStart, say } from './script.ts';
import type { Device } from './script.ts';
import type { Muted } from './sound.ts';

export const clockText = (seconds: number): string => {
  const s = Math.ceil(seconds - 1e-6);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/** How far up you are, as three stacked climbs and one small bird. */
export function drawRail(s: Surface, viewW: number, viewH: number, level: Level, eggY: number, section: number): void {
  const x = Math.round(viewW) - 11;
  const seg = 34;
  const gap = 4;
  const climbs = style.short ? level.sections.slice(0, 1) : level.sections;
  const total = climbs.length * (seg + gap) - gap;
  const bottom = Math.round(viewH / 2 + total / 2);
  climbs.forEach((sec, i) => {
    const y = bottom - i * (seg + gap) - seg;
    const u = clamp((sec.floor - eggY) / (sec.floor - sec.top), 0, 1);
    const empty = art('Interface/Height bar/To climb');
    stand(s, 'Interface/Height bar/To climb', x + 1, y + seg / 2 + empty.h / 2);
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

/** Shown as you set off, so it goes below the floor you are leaving. Where there is not the room, the top of the screen is far enough away. */
export function drawAreaName(s: Surface, viewW: number, viewH: number, index: number, age: number): void {
  const life = 3;
  if (age > life) return;
  const name = climbName(index);
  const cx = Math.round(viewW / 2);
  const scale = style.capitals ? 1 : 2;
  const w = textWidth(name, scale);
  const open = Math.min(easeOut(clamp(age / 0.25, 0, 1)), clamp((life - age) / 0.15, 0, 1));
  const half = Math.round((w / 2 + 9) * open);
  if (half < 4) return;
  const y = viewH < 300 ? Math.round(viewH) - 37 : 34;
  box(s, 'Interface/Box/Dark', cx - half - 1, y - 1, half * 2 + 2, 36);
  if (open < 1) return;
  measure(name, w, viewW - 26);
  drawText(s, say('The names of the climbs/Above the name', { number: index + 1 }), cx, y + 4, YOLK, { align: 'center', room: w + 12 });
  drawText(s, name.slice(0, Math.floor((age - 0.25) * 32)), cx - w / 2, y + (scale > 1 ? 14 : 18), WHITE, { scale });
}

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
  const button = (slot: number, picture: SpriteId): void => {
    const icon = art(picture);
    const x = Math.round(viewW) - INSET - BUTTON - slot * (BUTTON + 6);
    box(s, 'Interface/Box/Dark', x - 1, INSET - 2, BUTTON + 2, BUTTON + 2);
    s.blit(icon, x + (BUTTON - icon.w) / 2, INSET - 1 + (BUTTON - icon.h) / 2);
  };
  button(0, muted.sounds ? 'Interface/Buttons/Sound off' : 'Interface/Buttons/Sound on');
  button(1, muted.music ? 'Interface/Buttons/Music off' : 'Interface/Buttons/Music on');
  if (canPause) button(2, paused ? 'Interface/Buttons/Resume' : 'Interface/Buttons/Pause');
}

/** Left of this many pixels runs left; from here to the middle of the screen runs right. */
export const THUMB_SPLIT = 47;

/** Two arrows and a jump button. The areas that respond are far bigger than the pictures. */
export function drawThumbs(s: Surface, viewW: number, viewH: number, down: { left: boolean; right: boolean; jump: boolean }): void {
  const y = Math.round(viewH) - 44;
  const button = (x: number, on: boolean, glyph: string): void => {
    stand(s, on ? 'Interface/Thumb button/Held down' : 'Interface/Thumb button/Up', x + 17, y + 33);
    drawText(s, glyph, x + 17, y + 9, on ? YOLK : WHITE, { scale: 2, align: 'center' });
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
  const room = viewW - 8;
  const carry = climb === null ? '' : say('The first screen/Carry on', { climb: climbName(climb) });
  // Wide letters may need a second line for the longest of these.
  const [first = '', second] = style.capitals ? wrapText(carry, room) : [carry];
  const base = Math.round(viewH - (second ? 45 : 34));
  const line = (text: string, y: number): void => drawText(s, text, viewW / 2, y, WHITE, { align: 'center', edge: BLACK, room });
  if (t % 1.1 < 0.75) line(pressStart(device), base);
  if (climb !== null) {
    if (second) measure(carry, textWidth(carry), room * 1.7);
    line(first, base + 11);
    if (second) line(second, base + 22);
    line(say(device === 'touch' ? 'The first screen/Start over/On a phone' : 'The first screen/Start over/With keys'), Math.round(viewH) - 12);
  } else if (best > 0) line(say('The first screen/Best time', { time: clockText(best) }), base + 14);
}

/** A word in the corner, for things like the sound being switched off. */
export function drawNote(s: Surface, viewW: number, text: string): void {
  drawText(s, text, 10, 9, WHITE, { edge: BLACK, room: style.capitals ? viewW - 102 : viewW / 2 - 25 - 14 });
}

export function drawPause(s: Surface, viewW: number, viewH: number, device: Device): void {
  fill(s, 'Interface/Pause/Shade', 0, 0, s.w, s.h);
  const x = Math.round(viewW / 2);
  const rows = device === 'touch'
    ? [[say('Pausing/On a phone/Do this'), say('Pausing/On a phone/To')]] as const
    : (['Carry on', 'Checkpoint', 'Music', 'Game sounds', 'Run', 'Jump'] as const).map((what) => [say(`Pausing/${what}/Key`), say(`Pausing/${what}/What it does`)] as const);
  // Wide letters need a wider box, and sometimes a second line.
  const wide = style.capitals ? 238 : 176;
  const split = style.capitals ? 48 : 44;
  const room = wide - 16 - split;
  const said = rows.map(([key, what]) => [key, style.capitals ? wrapText(what, room) : [what]] as const);
  const tall = 38 + said.reduce((n, [, what]) => n + 1 + what.length * LINE_HEIGHT, 0);
  const y = Math.round((viewH - tall) / 2);
  const left = Math.round(x - wide / 2);
  const ink = style.dark ? WHITE : BLACK;
  box(s, 'Interface/Box/Light', left, y - 1, wide, tall + 2);
  drawText(s, say('Pausing/Title'), x, y + 8, ink, { scale: style.capitals ? 1 : 2, align: 'center', room: 160 });
  let down = y + 32;
  for (const [key, what] of said) {
    drawText(s, key, left + split, down, ink, { align: 'right', room: split - 6 });
    for (const line of what) {
      drawText(s, line, left + split + 10, down, ink, { room });
      down += LINE_HEIGHT;
    }
    down++;
  }
}

/** When the first climb is all there is: how it went, and how to do it again. */
export function drawCurtain(s: Surface, viewW: number, viewH: number, device: Device, went: { seconds: number; jumps: number; falls: number }, t: number): void {
  const x = Math.round(viewW / 2);
  const title = say('The first climb by itself/Title');
  const again = say(`The first climb by itself/Again/${device === 'touch' ? 'On a phone' : device === 'pad' ? 'With a gamepad' : 'On a keyboard'}`);
  const rows = [[say('The card at the end/Your time'), clockText(went.seconds)], [say('The card at the end/Your jumps'), String(went.jumps)], [say('The card at the end/Your falls'), String(went.falls)]] as const;
  const wide = Math.max(150, textWidth(title) + 28, textWidth(again) + 28);
  const y = Math.round(viewH * 0.3 - 46);
  const half = style.capitals ? 76 : 52;
  const ink = style.dark ? WHITE : BLACK;
  box(s, 'Interface/Box/Light', Math.round(x - wide / 2), y, wide, 92);
  drawText(s, title, x, y + 10, ink, { align: 'center', room: viewW - 24 });
  rows.forEach(([what, n], i) => {
    drawText(s, what, x - half, y + 29 + i * 13, ink, { room: half + 8 });
    drawText(s, n, x + half, y + 29 + i * 13, ink, { align: 'right', room: 40 });
  });
  if (t % 1.1 < 0.75) drawText(s, again, x, y + 74, ink, { align: 'center', room: viewW - 24 });
}
