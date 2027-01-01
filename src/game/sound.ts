import type { Synth } from '../engine/synth.ts';
import type { SoundName } from './game.ts';
import type { Voice } from './talk.ts';

const jitter = (v: number, by = 0.05): number => v * (1 + (Math.random() * 2 - 1) * by);

/** Midi note to Hz. */
export const hz = (n: number): number => 440 * 2 ** ((n - 69) / 12);

type Maker = (s: Synth, k: number, at: number) => void;

const arpeggio = (s: Synth, at: number, notes: readonly number[], gap: number, vol: number, tail: number): void =>
  notes.forEach((n, i) => {
    const last = i === notes.length - 1;
    s.tone({ wave: 'triangle', from: hz(n), time: last ? tail : gap * 2.6, vol, delay: i * gap }, at);
    s.tone({ wave: 'square', from: hz(n), time: last ? tail * 0.6 : gap * 1.6, vol: vol * 0.16, delay: i * gap }, at);
  });

const SOUNDS: Record<SoundName, Maker> = {
  jump: (s, _k, at) => {
    const f = jitter(310);
    s.tone({ from: f, to: f * 2.05, time: 0.13, vol: 0.26 }, at);
    s.hiss({ kind: 'highpass', from: 2400, time: 0.03, vol: 0.05 }, at);
  },
  kick: (s, _k, at) => {
    const f = jitter(270);
    s.hiss({ kind: 'bandpass', from: 1700, time: 0.05, vol: 0.24 }, at);
    s.tone({ from: f, to: f * 2.3, time: 0.13, vol: 0.26 }, at);
  },
  land: (s, k, at) => {
    s.tone({ wave: 'sine', from: jitter(150), to: 68, time: 0.07 + k * 0.05, vol: 0.12 + k * 0.3 }, at);
    s.hiss({ from: 900, time: 0.04 + k * 0.04, vol: 0.05 + k * 0.16 }, at);
  },
  splat: (s, _k, at) => {
    s.tone({ wave: 'sine', from: 140, to: 42, time: 0.26, vol: 0.6 }, at);
    s.hiss({ from: 1400, to: 200, time: 0.2, vol: 0.4 }, at);
    s.tone({ wave: 'square', from: 210, to: 90, time: 0.1, vol: 0.07, delay: 0.03 }, at);
  },
  step: (s, _k, at) => s.hiss({ kind: 'bandpass', from: jitter(1500, 0.25), q: 2, time: 0.022, vol: 0.07 }, at),
  scramble: (s, _k, at) => {
    s.hiss({ kind: 'bandpass', from: 1300, q: 2, time: 0.025, vol: 0.12 }, at);
    s.hiss({ kind: 'bandpass', from: 1800, q: 2, time: 0.025, vol: 0.12, delay: 0.045 }, at);
  },
  bounce: (s, _k, at) => {
    s.tone({ from: 170, to: 690, time: 0.28, vol: 0.3, wobble: [38, 24] }, at);
    s.tone({ wave: 'sine', from: 80, to: 210, time: 0.16, vol: 0.3 }, at);
  },
  squawk: (s, _k, at) => {
    // Buk, buk, bu-GAWK, and a great deal of flapping.
    const say = (delay: number, from: number, to: number, time: number, vol: number): void => {
      s.tone({ wave: 'sawtooth', from: jitter(from, 0.03), to, time, vol, delay, nose: 1300, wobble: [30, 40], attack: 0.008 }, at);
      s.tone({ wave: 'square', from: from / 2, to: to / 2, time, vol: vol * 0.3, delay, nose: 800, attack: 0.008 }, at);
    };
    say(0, 430, 330, 0.06, 0.4);
    say(0.11, 450, 340, 0.06, 0.4);
    say(0.22, 480, 620, 0.08, 0.5);
    say(0.3, 980, 540, 0.5, 0.6);
    for (let i = 0; i < 7; i++) s.hiss({ from: 900, to: 260, time: 0.08, attack: 0.02, vol: 0.2 - i * 0.02, delay: 0.05 + i * 0.09 }, at);
  },
  rope: (s, k, at) => s.tone({ from: jitter(190), to: 130, time: 0.16, vol: 0.12 + k * 0.18, wobble: [16, 30] }, at),
  shake: (s, _k, at) => {
    s.hiss({ kind: 'bandpass', from: 620, q: 3, time: 0.05, vol: 0.2 }, at);
    s.hiss({ kind: 'bandpass', from: 480, q: 3, time: 0.05, vol: 0.16, delay: 0.09 }, at);
  },
  crumble: (s, _k, at) => {
    for (let i = 0; i < 5; i++) s.hiss({ kind: 'bandpass', from: jitter(700, 0.5), q: 1.5, time: 0.06, vol: 0.16, delay: i * 0.035 }, at);
  },
  mend: () => {},
  flutter: (s, _k, at) => {
    for (let i = 0; i < 6; i++) s.hiss({ kind: 'bandpass', from: 2600 - i * 180, time: 0.035, vol: 0.09 - i * 0.01, delay: i * 0.05 }, at);
  },
  knock: (s, _k, at) => s.tone({ wave: 'sine', from: 940, to: 620, time: 0.035, vol: 0.05 }, at),
  goal: (s, _k, at) => arpeggio(s, at, [72, 76, 79, 84, 88], 0.085, 0.24, 1),
  swell: (s, _k, at) => {
    s.hiss({ kind: 'bandpass', from: 260, to: 3800, q: 0.9, time: 1.1, attack: 0.5, vol: 0.2 }, at);
    for (const n of [48, 55, 64, 71]) s.tone({ wave: 'triangle', from: hz(n), time: 1.7, attack: 0.5, vol: 0.07 }, at);
  },
  crow: (s, _k, at) => {
    // Cock, a, doodle, doo.
    const say = (delay: number, from: number, to: number, time: number, vol: number): void => {
      s.tone({ wave: 'sawtooth', from, to, time, vol, delay, nose: 1500, wobble: [14, 26], attack: 0.015 }, at);
      s.tone({ wave: 'square', from: from / 2, to: to / 2, time, vol: vol * 0.3, delay, nose: 900, attack: 0.015 }, at);
    };
    say(0, 560, 760, 0.13, 0.5);
    say(0.17, 640, 700, 0.1, 0.4);
    say(0.3, 760, 980, 0.2, 0.55);
    say(0.52, 1040, 560, 0.95, 0.6);
  },
  timeout: (s, _k, at) => {
    // An egg timer going off.
    for (let i = 0; i < 26; i++) s.tone({ wave: 'square', from: i % 2 ? 2350 : 2100, time: 0.034, vol: 0.075, delay: i * 0.034 }, at);
  },
  flap: (s, _k, at) => s.hiss({ from: 760, to: 170, time: 0.19, attack: 0.05, vol: 0.3 }, at),
  grab: (s, _k, at) => {
    s.tone({ from: 520, to: 230, time: 0.12, vol: 0.24 }, at);
    s.hiss({ from: 2200, to: 500, time: 0.12, vol: 0.16 }, at);
  },
  drop: (s, _k, at) => s.tone({ from: 620, to: 210, time: 0.2, vol: 0.2 }, at),
  tick: (s, k, at) => {
    s.tone({ wave: 'square', from: 1250, to: 900, time: 0.018, vol: 0.04 + k * 0.09 }, at);
    s.hiss({ kind: 'highpass', from: 3200, time: 0.014, vol: 0.03 + k * 0.07 }, at);
  },
  page: (s, _k, at) => s.tone({ from: 620, to: 900, time: 0.05, vol: 0.1 }, at),
  crack: (s, _k, at) => {
    for (let i = 0; i < 4; i++) s.hiss({ kind: 'highpass', from: jitter(2700, 0.2), time: 0.018, vol: 0.3 - i * 0.05, delay: i * 0.021 + Math.random() * 0.012 }, at);
  },
  pop: (s, _k, at) => s.tone({ from: 280, to: 940, time: 0.07, vol: 0.24 }, at),
  honk: (s, _k, at) => {
    s.tone({ wave: 'sawtooth', from: 330, to: 262, time: 0.17, vol: 0.4, nose: 950, attack: 0.012 }, at);
    s.tone({ wave: 'sawtooth', from: 300, to: 240, time: 0.13, vol: 0.32, nose: 950, attack: 0.012, delay: 0.2 }, at);
  },
  ouch: (s, _k, at) => {
    s.tone({ wave: 'square', from: jitter(520), to: 190, time: 0.12, vol: 0.12 }, at);
    s.hiss({ kind: 'bandpass', from: 1500, time: 0.06, vol: 0.22 }, at);
  },
  shutter: (s, k, at) => {
    s.hiss({ kind: 'bandpass', from: 900, q: 2, time: 0.04, vol: 0.12 * k }, at);
    s.tone({ wave: 'sine', from: 230, to: 120, time: 0.06, vol: 0.2 * k }, at);
  },
  acorn: (s, _k, at) => s.tone({ from: 880, to: 330, time: 0.5, vol: 0.06 }, at),
  cuckoo: (s, _k, at) => {
    s.tone({ wave: 'triangle', from: hz(79), time: 0.14, vol: 0.16 }, at);
    s.tone({ wave: 'triangle', from: hz(75), time: 0.2, vol: 0.16, delay: 0.17 }, at);
  },
  whirr: (s, _k, at) => {
    // Clockwork being let go, quicker and quicker until the door flies open.
    for (let i = 0; i < 9; i++) {
      const delay = 1.02 * (1 - (1 - i / 9) ** 1.7);
      s.tone({ wave: 'square', from: 700 + i * 70, to: 520 + i * 60, time: 0.022, vol: 0.07 + i * 0.012, delay }, at);
      s.hiss({ kind: 'bandpass', from: 2300, q: 2, time: 0.018, vol: 0.12, delay }, at);
    }
  },
  breeze: (s, _k, at) => {
    s.hiss({ kind: 'bandpass', from: 300, to: 1500, q: 3, time: 1.5, attack: 1.2, vol: 0.2 }, at);
    s.tone({ wave: 'sine', from: 520, to: 880, time: 1.4, attack: 1, vol: 0.05, wobble: [5, 30] }, at);
  },
  crackle: (s, _k, at) => {
    for (let i = 0; i < 6; i++) s.hiss({ kind: 'highpass', from: jitter(3000, 0.3), time: 0.016, vol: 0.1 + i * 0.02, delay: i * 0.13 }, at);
  },
  zap: (s, _k, at) => {
    s.tone({ wave: 'sawtooth', from: 900, to: 110, time: 0.2, vol: 0.12, wobble: [60, 200] }, at);
    s.hiss({ kind: 'highpass', from: 1800, time: 0.14, vol: 0.16 }, at);
  },
  lift: (s, _k, at) => s.hiss({ kind: 'bandpass', from: 400, to: 1500, q: 1.2, time: 0.5, attack: 0.15, vol: 0.14 }, at),
  start: (s, _k, at) => s.tone({ from: 420, to: 1250, time: 0.22, vol: 0.16 }, at),
  hatch: (s, _k, at) => {
    SOUNDS.crack(s, 1, at);
    arpeggio(s, at + 0.05, [79, 83, 86, 91, 95, 98], 0.05, 0.18, 0.7);
  },
  home: (s, _k, at) => arpeggio(s, at, [67, 71, 74, 79, 78, 79, 83, 86], 0.14, 0.2, 1.8),
};

/** The mixing desk: how loud each sound sits in the game. */
const MIX: Record<SoundName | 'voice', number> = {
  jump: 1.15, kick: 1, land: 0.9, splat: 1.05, step: 2.1, bounce: 0.8, squawk: 1.35, shake: 3.2, crumble: 3.3, mend: 0, scramble: 2.7,
  flutter: 1.7, knock: 1.2, goal: 1.35, swell: 1.25, crow: 1.3, timeout: 3.6, flap: 1.8, grab: 1.1, drop: 1.2, tick: 0.8, page: 1,
  crack: 1.4, hatch: 1.7, home: 1.5, pop: 1.1, honk: 1.4, rope: 0.8, start: 1.4,
  ouch: 1.1, shutter: 1.3, acorn: 1, cuckoo: 0.9, crackle: 1.2, zap: 0.9, lift: 1.2, whirr: 1.1, breeze: 1.2, voice: 0.8,
};

export function playSound(s: Synth, name: SoundName, strength = 1, at: number = s.ctx.currentTime): void {
  s.level = MIX[name];
  SOUNDS[name](s, strength, at);
  s.level = 1;
}

/** Birds talk in little sweeps; the letter picks the note. */
export function chirp(s: Synth, v: Voice, ch: string): void {
  const n = (ch.toLowerCase().charCodeAt(0) * 7) % 11;
  const f = v.pitch + (n / 11 - 0.4) * v.spread * 2;
  const soft = v.wave === 'triangle' ? 0.2 : 0.12;
  s.level = MIX.voice;
  s.tone({ wave: v.wave, from: f, to: f * (n % 2 ? 1.45 : 0.78), time: 0.055, vol: soft });
  s.level = 1;
}

// ------------------------------------------------------------------ mutes

/** The two halves of what comes out of the speakers, and whether the player has switched each one off. */
export interface Muted {
  music: boolean;
  /** Everything that is not music, birds talking and the wind included. */
  sounds: boolean;
}

/** Where each choice is kept in the browser, as yes or no. */
export const MUTE_KEYS: Record<keyof Muted, string> = { music: 'over-easy-music-muted', sounds: 'over-easy-sounds-muted' };

/** There used to be one button for both, so whatever it was left on counts for each until that one is changed. */
export function savedMutes(recall: (key: string) => string | null): Muted {
  const off = (half: keyof Muted): boolean => (recall(MUTE_KEYS[half]) ?? recall('over-easy-muted')) === 'yes';
  return { music: off('music'), sounds: off('sounds') };
}

// ------------------------------------------------------------------ music

interface Tune {
  /** Seconds per step. */
  step: number;
  /** Bars are `per` steps long; `chords` and `melody` have one entry per bar. */
  per: number;
  chords: readonly (readonly number[])[];
  melody: readonly (readonly (number | null)[])[];
  play: (s: Synth, at: number, step: number, chord: readonly number[], note: number | null, bar: number, out: AudioNode) => void;
}

const pluck = (s: Synth, at: number, n: number, vol: number, time: number, out: AudioNode, wave: OscillatorType = 'triangle'): void =>
  s.tone({ wave, from: hz(n), time, vol, attack: 0.006 }, at, out);

const _ = null;

const TUNES: readonly (Tune | null)[] = [
  null,
  // The Understory: a slow music box in A minor, mostly silence.
  {
    step: 0.34, per: 8,
    chords: [[45, 52, 57, 60], [41, 48, 57, 60], [48, 55, 60, 64], [43, 50, 59, 62]],
    melody: [
      [_, _, _, _, 76, _, _, 72], [_, _, _, _, _, _, _, _], [_, _, 79, _, 76, _, _, _], [_, _, _, _, 74, _, _, 71],
      [_, _, _, _, 72, _, 76, _], [_, _, 81, _, _, _, _, _], [_, _, _, _, 79, _, 76, _], [74, _, _, _, _, _, _, _],
    ],
    play: (s, at, step, c, note, _bar, out) => {
      if (step === 0) s.tone({ wave: 'sine', from: hz(c[0]!), time: 2.2, vol: 0.34, attack: 0.03 }, at, out);
      const arp = [1, 3, 2, 3][step >> 1]!;
      if (step % 2 === 0) pluck(s, at, c[arp]!, 0.13, 0.9, out);
      if (note) pluck(s, at, note, 0.15, 1.3, out);
    },
  },
  // Upper Perching: an oom-pah waltz for a town that is trying to sleep.
  {
    step: 0.235, per: 6,
    chords: [
      [41, 57, 60, 65], [41, 57, 60, 65], [36, 58, 60, 64], [43, 58, 60, 64], [36, 58, 60, 64], [43, 58, 60, 64], [41, 57, 60, 65], [36, 57, 60, 65],
      [41, 57, 60, 65], [45, 57, 60, 63], [46, 58, 62, 65], [41, 58, 62, 65], [43, 58, 62, 67], [36, 58, 60, 64], [41, 57, 60, 65], [36, 57, 60, 65],
    ],
    melody: [
      [72, _, 77, _, 81, _], [79, _, 77, _, 72, _], [76, _, 79, _, 82, _], [81, _, 79, _, 76, _],
      [70, _, 76, _, 79, _], [77, _, 76, _, 72, _], [69, _, 72, _, 77, _], [81, _, _, _, _, _],
      [72, _, 77, _, 81, _], [84, _, 81, _, 77, _], [74, _, 77, _, 82, _], [81, _, 79, _, 77, _],
      [82, _, 79, _, 74, _], [72, _, 76, _, 79, _], [81, _, 77, _, 72, _], [77, _, _, _, _, _],
    ],
    play: (s, at, step, c, note, bar, out) => {
      if (step === 0) s.tone({ wave: 'sine', from: hz(c[0]!), time: 0.5, vol: 0.4, attack: 0.01 }, at, out);
      if (step === 2 || step === 4) for (const n of c.slice(1)) pluck(s, at, n, 0.055, 0.22, out);
      // The tune sits out every other time round.
      if (note && Math.floor(bar / 16) % 2 === 0) pluck(s, at, note, 0.13, 0.5, out);
      else if (note && step === 0) pluck(s, at, note + 12, 0.06, 0.9, out);
    },
  },
  // Thin Air: quick, high and open, in D.
  {
    step: 0.15, per: 16,
    chords: [[38, 62, 66, 69, 74], [45, 61, 64, 69, 73], [47, 62, 66, 71, 74], [43, 62, 67, 71, 74]],
    melody: [
      [81, _, _, _, _, _, 78, _, _, _, _, _, 76, _, _, _], [_, _, _, _, 76, _, _, _, 81, _, _, _, _, _, _, _],
      [78, _, _, _, _, _, 74, _, _, _, _, _, 78, _, _, _], [_, _, _, _, 79, _, _, _, 74, _, _, _, _, _, _, _],
    ],
    play: (s, at, step, c, note, bar, out) => {
      if (step === 0) {
        s.tone({ wave: 'sine', from: hz(c[0]!), time: 2.3, vol: 0.3, attack: 0.08 }, at, out);
        for (const n of c.slice(1, 4)) s.tone({ wave: 'triangle', from: hz(n), time: 2.5, vol: 0.035, attack: 0.6 }, at, out);
      }
      const up = [1, 2, 3, 4, 3, 2, 1, 2, 3, 4, 3, 2, 3, 4, 3, 2][step]!;
      if (step % 2 === 0 || bar % 8 > 3) pluck(s, at, c[up]! + 12, step % 4 ? 0.035 : 0.06, 0.32, out, 'sine');
      if (note && bar % 8 > 1) pluck(s, at, note, 0.09, 0.9, out);
    },
  },
  // Home.
  {
    step: 0.3, per: 8,
    chords: [[43, 59, 62, 67], [42, 57, 62, 66], [40, 59, 64, 67], [36, 60, 64, 67]],
    melody: [[74, _, _, 79, _, _, 78, _], [74, _, _, _, 69, _, _, _], [71, _, _, 76, _, _, 74, _], [72, _, _, _, 67, _, _, _]],
    play: (s, at, step, c, note, _bar, out) => {
      if (step === 0) s.tone({ wave: 'sine', from: hz(c[0]!), time: 2.3, vol: 0.32, attack: 0.03 }, at, out);
      if (step % 2 === 0) pluck(s, at, c[1 + ((step / 2) % 3)]!, 0.09, 0.8, out);
      if (note) pluck(s, at, note, 0.14, 1.1, out);
    },
  },
];

/** Schedules whichever tune is wanted, a little ahead of time, so it never stutters with the frame rate. */
export class Jukebox {
  private s: Synth;
  private want = 0;
  private now = 0;
  private out: GainNode;
  private next = 0;
  private count = 0;

  constructor(s: Synth) {
    this.s = s;
    this.out = s.ctx.createGain();
    this.out.connect(s.music);
  }

  tune(i: number): void {
    this.want = i;
  }

  update(): void {
    const { ctx } = this.s;
    if (this.want !== this.now) {
      this.now = this.want;
      const old = this.out;
      old.gain.setTargetAtTime(0, ctx.currentTime, 0.12);
      setTimeout(() => old.disconnect(), 1500);
      this.out = ctx.createGain();
      this.out.connect(this.s.music);
      this.next = ctx.currentTime + 0.35;
      this.count = 0;
    }
    // After a stall (a background tab), pick up from now rather than playing everything at once.
    if (this.next < ctx.currentTime - 0.2) this.next = ctx.currentTime + 0.05;
    this.schedule(ctx.currentTime + 0.18);
  }

  /** Queue up every note that starts before `until`. */
  schedule(until: number): void {
    const t = TUNES[this.now];
    if (!t) return;
    while (this.next < until) {
      const step = this.count % t.per;
      const bar = Math.floor(this.count / t.per);
      t.play(this.s, this.next, step, t.chords[bar % t.chords.length]!, t.melody[bar % t.melody.length]![step] ?? null, bar, this.out);
      this.next += t.step;
      this.count++;
    }
  }
}
