/** Plays an edited climb, starting from any ledge. Nothing in it is kept: no progress, times or scores. */
import { Display } from '../engine/display.ts';
import { Input } from '../engine/input.ts';
import { emptySave, Game } from '../game/game.ts';
import type { Level } from '../game/level/types.ts';
import { cornerButtonAt, THUMB_SPLIT } from '../game/hud.ts';
import { DT } from '../game/tuning.ts';
import { el } from './paper.ts';
import { button } from './publish.ts';

const STILL = { x: 0, jump: false, pressed: false };

/** `from` is the platform to start on. Afterwards `done` hears the height the egg had got to. */
export function tryOut(level: Level, section: number, from: number, done: (h: number) => void): void {
  const canvas = el('canvas', {});
  const over = new AbortController();
  const display = new Display(canvas);
  const game = new Game({ play() {}, chirp() {}, tune() {}, wind() {}, load: emptySave, save() {} }, level);
  const input = new Input(canvas, over.signal);
  game.muted = { music: true, sounds: true };

  const begin = (): void => {
    const { sim } = game;
    const p = level.plats[from]!;
    // Shutters may be shut: wait until there is something to stand on.
    for (let i = 0; i < 2400 && sim.gone[from]; i++) sim.step(STILL);
    sim.events.length = 0;
    const x = p.look === 'floor' ? level.sections[section]!.spawnX : sim.px[from]! + p.w / 2;
    game.startAt(section, x, sim.topAt(p, x) - 0.5);
  };
  const close = (): void => {
    if (over.signal.aborted) return;
    over.abort();
    room.remove();
    document.body.style.overflow = '';
    done(level.sections[section]!.floor - game.sim.egg.y);
  };
  const room = el('div', { class: 'tryout' }, canvas, el('div', { class: 'actions' }, button('Start again', () => {
    begin();
    (document.activeElement as HTMLElement | null)?.blur();
  }), button('Back to editing', close, 'main')));

  const pause = (on: boolean): void => {
    game.paused = on;
    input.letGo();
  };
  input.onKey = (code) => {
    if (code === 'Escape') close();
    else if (code === 'KeyR') begin();
    else if (code === 'KeyP') pause(!game.paused);
    else if (game.paused && (code === 'Space' || code === 'Enter')) pause(false);
  };
  input.onTap = (x, y) => {
    const { w, h } = display.view;
    const corner = cornerButtonAt(w, x * w, y * h, game.mode === 'play');
    if (corner && corner !== 'pause') game.note('There is no sound in here');
    else if (corner || game.paused) pause(!game.paused);
    else return false;
    return true;
  };
  document.body.style.overflow = 'hidden';
  document.body.append(room);
  begin();

  let last = performance.now();
  let owed = 0;
  const frame = (now: number): void => {
    if (over.signal.aborted) return;
    requestAnimationFrame(frame);
    if (display.fit()) {
      game.resize(display.view.w, display.view.h);
      input.split = THUMB_SPLIT / display.view.w;
    }
    owed += Math.min(0.1, Math.max(0, (now - last) / 1000));
    last = now;
    input.poll();
    game.device = input.device;
    game.thumbs = input.device === 'touch' ? input.thumbs : null;
    if (game.paused) owed = 0;
    while (owed >= DT) {
      game.update(input.take());
      owed -= DT;
    }
    const { layers, tint } = game.draw(game.paused ? 1 : owed / DT);
    display.present(layers, tint);
  };
  requestAnimationFrame(frame);
}
