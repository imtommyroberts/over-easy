import { Display } from './engine/display.ts';
import { Input } from './engine/input.ts';
import { TextField } from './engine/textfield.ts';
import { MUSIC_LEVEL, Synth } from './engine/synth.ts';
import { BOARD_URL, OnlineBoard } from './game/board.ts';
import { style } from './game/art/style.ts';
import { emptySave, Game } from './game/game.ts';
import type { Outside, Save } from './game/game.ts';
import { cornerButtonAt, THUMB_SPLIT } from './game/hud.ts';
import type { CornerButton } from './game/hud.ts';
import { say } from './game/script.ts';
import { chirp, Jukebox, MUTE_KEYS, playSound, savedMutes } from './game/sound.ts';
import type { Muted } from './game/sound.ts';
import { DT } from './game/tuning.ts';

const KEY = style.short ? `over-easy-first-climb-${style.bits}` : 'over-easy';
const PLAYER = 'over-easy-player';

const remember = (key: string, value: string): void => {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Private browsing: progress simply lasts as long as the tab.
  }
};
const recall = (key: string): string | null => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};

/** Sound starts on the first key press or tap, which is the earliest a browser allows it. */
class Speakers implements Outside {
  readonly muted = savedMutes(recall);
  board = BOARD_URL && !style.short ? new OnlineBoard(BOARD_URL, { read: () => recall(PLAYER), write: (v) => remember(PLAYER, v) }) : null;
  private synth: Synth | null = null;
  private box: Jukebox | null = null;
  private air: GainNode | null = null;
  private wanted = 0;
  private ducked = false;

  wake(): void {
    if (this.synth) {
      const { ctx } = this.synth;
      if (ctx instanceof AudioContext && ctx.state === 'suspended') void ctx.resume();
      return;
    }
    try {
      const ctx = new AudioContext();
      void ctx.resume();
      this.synth = new Synth(ctx);
      if (style.bits !== 32) this.synth.chip = style.bits;
      this.box = new Jukebox(this.synth);
      this.box.tune(this.wanted);
      this.air = this.synth.breeze();
      this.balance();
    } catch {
      // No audio on this device; the game is fine without it.
    }
  }

  mute(half: keyof Muted, on: boolean): void {
    this.muted[half] = on;
    remember(MUTE_KEYS[half], on ? 'yes' : 'no');
    this.balance();
  }

  /** Hush the music while paused. */
  duck(on: boolean): void {
    this.ducked = on;
    this.balance(0.08);
  }

  /** Bring both halves to the level they should be at. The music plays on unheard, so it comes back in its place. */
  private balance(ease = 0.02): void {
    if (!this.synth) return;
    const { ctx, music, effects } = this.synth;
    music.gain.setTargetAtTime(this.muted.music ? 0 : this.ducked ? MUSIC_LEVEL * 0.25 : MUSIC_LEVEL, ctx.currentTime, ease);
    effects.gain.setTargetAtTime(this.muted.sounds ? 0 : 1, ctx.currentTime, ease);
  }

  update(): void {
    this.box?.update();
  }

  play: Outside['play'] = (name, strength = 1) => {
    if (this.synth && !this.muted.sounds) playSound(this.synth, name, strength);
  };
  chirp: Outside['chirp'] = (voice, ch) => {
    if (this.synth && !this.muted.sounds) chirp(this.synth, voice, ch);
  };
  tune: Outside['tune'] = (section) => {
    this.wanted = section;
    this.box?.tune(section);
  };
  wind: Outside['wind'] = (strength) => {
    if (this.air && this.synth) this.air.gain.setTargetAtTime(strength * 0.5, this.synth.ctx.currentTime, 0.1);
  };

  load(): Save {
    try {
      return { ...emptySave(), ...this.last, ...(JSON.parse(recall(KEY) ?? '{}') as Partial<Save>) };
    } catch {
      return emptySave();
    }
  }
  private last: Partial<Save> = {};
  save(s: Save): void {
    this.last = { ...s };
    remember(KEY, JSON.stringify(s));
  }
}

const canvas = document.querySelector('canvas')!;
const display = new Display(canvas);
display.fixed = style.view;
const speakers = new Speakers();
const game = new Game(speakers);
// Thumbs may be beside the picture when it does not fill the screen.
const input = new Input(style.view ? document.body : canvas, undefined, canvas);
if (window.matchMedia('(pointer: coarse)').matches) input.device = 'touch';

const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
game.calm = calm.matches;
calm.addEventListener('change', () => (game.calm = calm.matches));

const pause = (on: boolean): void => {
  if (on && game.mode !== 'play') return;
  game.paused = on;
  speakers.duck(on);
  input.letGo();
};

const toggle = (half: keyof Muted): void => {
  const off = !speakers.muted[half];
  speakers.mute(half, off);
  game.note(say(`Notes in the corner/${half === 'music' ? 'Music' : 'Game sounds'}/${off ? 'Off' : 'On'}`));
};
/** The corner button under a point given as fractions of the screen. */
const buttonAt = (x: number, y: number): CornerButton | null => cornerButtonAt(display.view.w, x * display.view.w, y * display.view.h, game.mode === 'play');

input.onWake = () => speakers.wake();
input.onKey = (code) => {
  if (code === 'KeyM') toggle('music');
  else if (code === 'KeyG') toggle('sounds');
  else if (code === 'Escape' || code === 'KeyP') pause(!game.paused);
  else if (game.paused && (code === 'Space' || code === 'Enter')) pause(false);
  else if (code === 'KeyR' && game.paused) {
    game.retry();
    pause(false);
  } else if (code === 'KeyN' && game.mode === 'title') game.begin(true);
};

/** Typing a name on the leaderboard. */
const field = new TextField(say('Around the game/Read out/The name box'));
field.onType = (text) => game.finale?.type(text) ?? text;
field.onEnter = () => game.finale?.submit();
field.onEscape = () => game.finale?.back();
field.letterAt = (x) => game.finale?.letterAt((x * (window.devicePixelRatio || 1)) / display.scale) ?? 0;
const placeField = (): void => {
  const box = game.finale?.field ?? null;
  const k = display.scale / (window.devicePixelRatio || 1);
  field.sync(box && { x: box.x * k, y: box.y * k, w: box.w * k, h: box.h * k }, game.finale?.text ?? '');
  if (!game.finale) return;
  game.finale.caret = box ? field.caret : null;
  game.finale.selected = box ? field.selected : [0, 0];
};

input.onTap = (x, y) => {
  const button = buttonAt(x, y);
  if (button === 'pause') pause(!game.paused);
  else if (button) toggle(button);
  if (button) return true;
  if (game.finale) {
    game.finale.tap(x * display.view.w, y * display.view.h);
    // Phones only bring up the keyboard during the tap itself, so do not wait for the next frame.
    game.draw(1);
    placeField();
    return true;
  }
  if (game.paused) {
    pause(false);
    return true;
  }
  if (game.mode === 'title' && game.underway && y > 1 - 18 / display.view.h) {
    game.begin(true);
    return true;
  }
  return false;
};
canvas.addEventListener('pointermove', (e) => {
  canvas.style.cursor = buttonAt(e.offsetX / canvas.clientWidth, e.offsetY / canvas.clientHeight) ? 'pointer' : '';
});
// The clock should not run while nobody is looking.
window.addEventListener('blur', () => pause(true));
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) return;
  pause(true);
  // On a phone this is often the last thing a page is told.
  game.keep();
});
window.addEventListener('pagehide', () => game.keep());

let last = performance.now();
let owed = 0;

function frame(now: number): void {
  requestAnimationFrame(frame);
  if (display.fit()) {
    game.resize(display.view.w, display.view.h);
    input.split = THUMB_SPLIT / display.view.w;
  }
  const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
  last = now;
  input.poll();
  game.device = input.device;
  // Nobody is running anywhere while a bird talks.
  input.anywhere = game.saying !== null;
  game.thumbs = input.device === 'touch' ? input.thumbs : null;
  game.muted = speakers.muted;
  game.focused = document.hasFocus();
  // Pads have no key events, so their button has to be noticed here.
  if (game.paused && input.device === 'pad' && input.take().pressed) pause(false);
  if (!game.paused) {
    owed += dt;
    while (owed >= DT && !game.paused) {
      game.update(input.take());
      owed -= DT;
    }
  }
  speakers.update();
  const { layers, tint } = game.draw(game.paused ? 1 : owed / DT);
  display.present(layers, tint);
  placeField();
}

/** Where the page is hosted, an update can replace it mid-climb. Carry the climb across. */
interface Host {
  hot?: { snapshot(fn: () => unknown): void; ready?: (start: (data: { climb?: Save | null }) => void) => void; data?: { climb?: Save | null } };
}
const { hot } = (window as unknown as { claude?: Host }).claude ?? {};
const start = (data: { climb?: Save | null } = {}): void => {
  if (data.climb) game.thaw(data.climb);
  requestAnimationFrame(frame);
};
hot?.snapshot(() => ({ climb: game.snapshot() }));
if (hot?.ready) hot.ready(start);
else start(hot?.data);

// Handy from the console, and how the browser tests look inside.
Object.assign(globalThis, { overEasy: { game, input, display, speakers, OnlineBoard } });
