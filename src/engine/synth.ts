export interface Tone {
  wave?: OscillatorType;
  from: number;
  to?: number;
  time: number;
  vol: number;
  attack?: number;
  delay?: number;
  /** Vibrato depth in Hz and rate. */
  wobble?: [number, number];
  /** Band-pass centre, for a nasal voice. */
  nose?: number;
}

export interface Hiss {
  time: number;
  vol: number;
  from: number;
  to?: number;
  kind?: BiquadFilterType;
  q?: number;
  delay?: number;
  attack?: number;
}

export const MUSIC_LEVEL = 0.24;

/** Two building blocks, tones and noise, from which every sound in the game is made. */
export class Synth {
  readonly ctx: BaseAudioContext;
  readonly effects: GainNode;
  readonly music: GainNode;
  readonly master: GainNode;
  /** Multiplies the volume of everything played while it is set. */
  level = 1;
  /** Which old sound chip to sound like, if any: 8 for square waves and rough noise, 16 for one wave bending another. */
  chip: 0 | 8 | 16 = 0;
  private pulse: PeriodicWave;
  private rough: AudioBuffer;
  private noise: AudioBuffer;

  constructor(ctx: BaseAudioContext) {
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = 0.8;
    // Soft clipping for safety. A compressor would do it too, but it takes the snap out of a jump.
    const half = ctx.createGain();
    half.gain.value = 0.5;
    const clip = ctx.createWaveShaper();
    clip.curve = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh(i / 256 - 2));
    this.master.connect(half).connect(clip).connect(ctx.destination);
    this.effects = ctx.createGain();
    this.effects.connect(this.master);
    this.music = ctx.createGain();
    this.music.gain.value = MUSIC_LEVEL;
    this.music.connect(this.master);
    this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // Noise that is only ever up or down, and a wave that is up for a quarter of the time.
    this.rough = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const r = this.rough.getChannelData(0);
    for (let i = 0; i < r.length; i++) r[i] = i % 4 ? r[i - 1]! : Math.random() < 0.5 ? -1 : 1;
    const wave = Float32Array.from({ length: 32 }, (_, n) => (n ? (2 / (n * Math.PI)) * Math.sin(n * Math.PI * 0.25) : 0));
    this.pulse = ctx.createPeriodicWave(wave, new Float32Array(32), { disableNormalization: true });
  }

  private envelope(at: number, attack: number, time: number, vol: number, into: AudioNode): GainNode {
    const g = this.ctx.createGain();
    const v = vol * this.level;
    const end = at + Math.max(time, attack + 0.012);
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(v, at + attack);
    g.gain.exponentialRampToValueAtTime(v * 0.05, end - 0.006);
    g.gain.linearRampToValueAtTime(0, end);
    g.connect(into);
    return g;
  }

  tone(o: Tone, at: number = this.ctx.currentTime, into: AudioNode = this.effects): void {
    const t = at + (o.delay ?? 0);
    const osc = this.ctx.createOscillator();
    const wave = o.wave ?? 'triangle';
    osc.type = wave;
    if (this.chip === 8) {
      if (wave === 'sine') osc.type = 'triangle';
      else osc.setPeriodicWave(this.pulse);
    } else if (this.chip === 16 && (wave === 'sine' || wave === 'triangle')) {
      osc.type = 'sine';
      const bend = this.ctx.createOscillator();
      const depth = this.ctx.createGain();
      bend.type = 'sine';
      bend.frequency.setValueAtTime(o.from, t);
      if (o.to !== undefined) bend.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t + o.time);
      depth.gain.setValueAtTime(o.from * 1.7, t);
      depth.gain.exponentialRampToValueAtTime(o.from * 0.2, t + o.time);
      bend.connect(depth).connect(osc.frequency);
      bend.start(t);
      bend.stop(t + o.time + 0.03);
    }
    osc.frequency.setValueAtTime(o.from, t);
    if (o.to !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t + o.time);
    if (o.wobble) {
      const lfo = this.ctx.createOscillator();
      const depth = this.ctx.createGain();
      lfo.frequency.value = o.wobble[1];
      depth.gain.value = o.wobble[0];
      lfo.connect(depth).connect(osc.frequency);
      lfo.start(t);
      lfo.stop(t + o.time);
    }
    let out: AudioNode = this.envelope(t, o.attack ?? 0.004, o.time, this.chip === 8 && o.wave !== 'sine' ? o.vol * 0.6 : o.vol, into);
    if (o.nose) {
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = o.nose;
      f.Q.value = 1.6;
      f.connect(out);
      out = f;
    }
    osc.connect(out);
    osc.start(t);
    osc.stop(t + o.time + 0.03);
  }

  hiss(o: Hiss, at: number = this.ctx.currentTime, into: AudioNode = this.effects): void {
    const t = at + (o.delay ?? 0);
    const src = this.ctx.createBufferSource();
    src.buffer = this.chip === 8 ? this.rough : this.noise;
    src.loop = true;
    const f = this.ctx.createBiquadFilter();
    f.type = o.kind ?? 'lowpass';
    f.Q.value = o.q ?? 0.8;
    f.frequency.setValueAtTime(o.from, t);
    if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + o.time);
    src.connect(f).connect(this.envelope(t, o.attack ?? 0.003, o.time, o.vol, into));
    src.start(t, Math.random() * 0.8);
    src.stop(t + o.time + 0.03);
  }

  /** An endless rush of air whose loudness can be steered. */
  breeze(): GainNode {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 520;
    f.Q.value = 0.7;
    const g = this.ctx.createGain();
    g.gain.value = 0;
    src.connect(f).connect(g).connect(this.effects);
    src.start();
    return g;
  }
}
