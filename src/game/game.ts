import type { Layer, Tint } from '../engine/frame.ts';
import { approach, clamp, easeOut, lerp, smoothDamp, smoothstep, TAU } from '../engine/math.ts';
import type { Spring } from '../engine/math.ts';
import { DIM, FILL, LINE, WHITE, YOLK } from '../engine/palette.ts';
import type { Palette } from '../engine/palette.ts';
import { Particles } from '../engine/particles.ts';
import { CLEAR, Surface } from '../engine/surface.ts';
import { art, bend, enlarged, stand, turn } from './art/art.ts';
import { drawStork, STORK_H, STORK_W, STORK_X, STORK_Y } from './art/birds.ts';
import { RATES } from './art/layers.ts';
import { BEAT as DRAWING, breathe, flicker, idle } from './art/motion.ts';
import { DANCE, diving, marching, PLAYER_BOX, stuck } from './art/player.ts';
import { Actor } from './actor.ts';
import type { Board } from './board.ts';
import { Cast, VOICES } from './cast.ts';
import { BEAT, danceStep } from './dance.ts';
import { Finale } from './finale.ts';
import { drawAreaName, drawClock, drawCornerButtons, drawNote, drawPause, drawPrompt, drawRail, drawStart, drawThumbs } from './hud.ts';
import { buildLevel } from './level/index.ts';
import { FIELD } from './level/types.ts';
import type { Level, Section } from './level/types.ts';
import { MARGIN } from './level/builder.ts';
import { PALETTES } from './palettes.ts';
import { drawForeground } from './paint/decor.ts';
import { drawDust } from './paint/dust.ts';
import { drawHazard, drawUpdraft } from './paint/hazards.ts';
import { drawGust, drawSock } from './paint/wind.ts';
import { cloudy, COVER } from './paint/kit.ts';
import { Props } from './paint/props.ts';
import { inSlow, paintScenery } from './paint/scenery.ts';
import type { Scenery } from './paint/scenery.ts';
import { clockFace } from './paint/town.ts';
import * as script from './script.ts';
import type { Device } from './script.ts';
import { brewing, gale, Sim, threat, windAt } from './sim.ts';
import type { Controls, Egg, SimEvent, SimSnapshot } from './sim.ts';
import type { Muted } from './sound.ts';
import { BUBBLE, bubble, Talk } from './talk.ts';
import type { Speaker, Voice } from './talk.ts';
import { CUCKOO_WARN, DT, SECTION_SECONDS } from './tuning.ts';

export type SoundName =
  | 'jump' | 'kick' | 'land' | 'splat' | 'step' | 'bounce' | 'squawk' | 'shake' | 'crumble' | 'mend' | 'scramble'
  | 'flutter' | 'knock' | 'goal' | 'swell' | 'crow' | 'timeout' | 'flap' | 'grab' | 'drop' | 'tick' | 'page'
  | 'cheer' | 'home' | 'pop' | 'honk' | 'rope' | 'start'
  | 'ouch' | 'shutter' | 'acorn' | 'cuckoo' | 'crackle' | 'zap' | 'lift' | 'whirr' | 'breeze';

/** What the game needs from the outside world. The tests pass in a silent one. */
export interface Outside {
  play(name: SoundName, strength?: number): void;
  chirp(voice: Voice, ch: string): void;
  /** 0 silence, 1-3 the tune for that section. */
  tune(section: number): void;
  wind(strength: number): void;
  load(): Save;
  save(s: Save): void;
  /** Left out when there is nowhere to keep shared scores. */
  board?: Board | null;
}

export interface Save {
  /** Furthest checkpoint reached on the current climb. */
  section: number;
  /** Best total time, in seconds, or 0. */
  best: number;
  /** Seconds on the clock this climb, failed attempts included. Still the finished time throughout the ending. */
  time: number;
  falls: number;
  rides: number;
  /** Has the owl explained everything already? */
  met: boolean;
  /** An attempt that was under way when this was written, or null. */
  climb: Climb | null;
}

/** An attempt, stopped mid-step. */
export interface Climb {
  /** The level it was made on. A climb cannot be resumed once the ledges have moved. */
  level: string;
  sim: SimSnapshot;
}

export const emptySave = (): Save => ({ section: 0, best: 0, time: 0, falls: 0, rides: 0, met: false, climb: null });

/** The quicker of two times, where 0 means there isn't one. */
const quicker = (a: number, b: number): number => (a && b ? Math.min(a, b) : a || b);

/** A short name for a level that changes whenever anything that matters to the climb does. */
const fingerprint = (level: Level): string => {
  let h = 0;
  const { plats, winds, hazards, updrafts, sections } = level;
  const text = JSON.stringify({ plats, winds, hazards, updrafts, sections }, (key, value: unknown) => (key === 'seed' ? undefined : value));
  for (const ch of text) h = (Math.imul(h, 31) + ch.charCodeAt(0)) | 0;
  return h.toString(36);
};

/** Typed arrays do not survive JSON; ordinary ones do. */
const storable = (s: SimSnapshot): SimSnapshot =>
  Object.fromEntries(Object.entries(s).map(([k, v]) => [k, ArrayBuffer.isView(v) ? Array.from(v as Float64Array) : v])) as unknown as SimSnapshot;

type Mode = 'title' | 'plunge' | 'wake' | 'talk' | 'play' | 'cheer' | 'carry' | 'ending';

/** Seconds from the end of the stork's speech until the bird is beside itself, and from then until it dances. */
const CHEER_AT = 1;
const DANCE_AT = 1.7;

/** How far it marches either side of the middle of the nest, how fast, and how long it stares from each end. */
const MARCH = { reach: 17, speed: 26, stare: 0.5 };
/** Before the dive: a look at whoever pressed the button, then a run-up that goes nowhere. */
const STARE = 0.35;
const WINDUP = 0.75;
/** How long its head stays in the ground. */
const STUCK = 0.95;

/** How far the backdrop and mid ground slide sideways as the egg crosses the field, as a share of how far it is from the middle. */
const LEAN = 0.12;

const IDLE: Controls = { x: 0, jump: false, pressed: false };

export class Game {
  readonly level: Level;
  private readonly levelId: string;
  readonly sim: Sim;
  readonly scenery: Scenery;
  readonly props: Props;
  readonly cast: Cast;
  readonly dust = new Particles();
  readonly actor = new Actor();

  mode: Mode = 'title';
  paused = false;
  /** What has been switched off, for drawing the buttons. */
  muted: Muted = { music: false, sounds: false };
  device: Device = 'keys';
  /** Set when the player has asked their system for less motion. */
  calm = false;
  /** False until the page can hear key presses. */
  focused = true;
  /** On-screen buttons, when somebody is playing with their thumbs. */
  thumbs: { left: boolean; right: boolean; jump: boolean } | null = null;
  save: Save;

  private out: Outside;
  private t = 0;
  private modeT = 0;
  private freeze = 0;
  private latched = false;
  private view = { w: 384, h: 240 };
  private layers!: { backdrop: Surface; midground: Surface; world: Surface; front: Surface; foreground: Surface; hud: Surface };
  private playerArt = new Surface(PLAYER_BOX, PLAYER_BOX);
  private storkArt = new Surface(STORK_W, STORK_H);

  private camY: Spring = { pos: 0, vel: 0 };
  private camX: Spring = { pos: 0, vel: 0 };
  /** Where the egg is, as far as the other layers are concerned. The climb itself never slides. */
  private lean: Spring = { pos: 0, vel: 0 };
  private anchor = 0;
  private shake = 0;
  private prev = { camX: 0, camY: 0, lean: 0, eggX: 0, eggY: 0 };

  /** Stands in for the simulated egg during scripted scenes. */
  private puppet: Egg | null = null;
  private talk: Talk | null = null;
  private heckler: { text: string; age: number } | null = null;
  private toast: { text: string; age: number } | null = null;
  private heckleOrder: string[] = [];
  private pal = 2;
  private ring: { x: number; y: number; t: number; to: number } | null = null;
  private areaAge = 99;
  private flag = [0, 0];
  private lastTick = 0;
  /** Seconds of climbing since it was last written down. */
  private unkept = 0;
  private live = new Set<number>();
  private wasAloft = false;
  private rideFrom = { x: 0, y: 0 };
  private stork = { x: 0, y: 0, dir: 1, on: false, leaving: 0, flap: 0, holding: false, better: false };
  /** The last scene. Step 1 is the stork's speech, and everything after that is joy. */
  private homecoming = { step: 0, t: 0 };
  /** When the tune at home began, so the dance can keep time with it. */
  private tuneAt = 0;
  /** The card at the end, once it is up. */
  finale: Finale | null = null;

  constructor(out: Outside, level = buildLevel()) {
    this.out = out;
    this.level = level;
    this.levelId = fingerprint(level);
    this.sim = new Sim(level);
    this.scenery = paintScenery(level);
    this.props = new Props(this.sim);
    this.cast = new Cast(level, this.sim);
    this.save = out.load();
    this.cast.onFlutter = (x, y) => {
      this.out.play('flutter');
      for (let i = 0; i < 2; i++) this.dust.add({ x, y: y - 6, vx: Math.random() * 30 - 15, vy: 8, life: 1.6, kind: 'feather', colour: WHITE, drag: 0.6 });
    };
    this.cast.onKnock = () => this.out.play('knock');
    this.resize(384, 240);
    this.toTitle();
  }

  // ------------------------------------------------------------------ layout

  resize(w: number, h: number): void {
    this.view = { w, h };
    const sw = Math.ceil(w) + 2;
    const sh = Math.ceil(h) + 2;
    this.layers = {
      backdrop: new Surface(sw, sh), midground: new Surface(sw, sh), world: new Surface(sw, sh), front: new Surface(sw, sh), foreground: new Surface(sw, sh), hud: new Surface(sw, sh),
    };
    if (this.mode === 'title') this.camY.pos = this.titleCamera();
    this.camX.pos = this.wantX();
    this.prev.camX = this.camX.pos;
    this.prev.camY = this.camY.pos;
  }

  private get nestY(): number {
    return this.level.sections[2]!.top;
  }
  /** The middle of the nest. */
  private get nestX(): number {
    const p = this.level.plats.find((q) => q.goal === 2)!;
    return p.x + p.w / 2;
  }
  /** On the title and at the end, when the nest is the middle of the picture. */
  private get atHome(): boolean {
    return this.mode === 'title' || this.mode === 'ending' || (this.mode === 'talk' && this.homecoming.step > 0);
  }
  private titleCamera(): number {
    return this.nestY - Math.max(this.view.h * 0.68, 142);
  }
  /** The page of dialogue on screen, in full. */
  get saying(): string | null {
    return this.talk && !this.talk.over ? this.talk.text : null;
  }
  /** How the player would press jump at the moment. */
  private get pressing(): Device | 'click' {
    return this.device === 'keys' && !this.focused ? 'click' : this.device;
  }
  /** How to turn the owl's pages. By the time the other birds talk, the player knows. */
  get prompt(): string | null {
    if (this.saying === null || this.talk!.who !== this.cast.owl) return null;
    return script.turnPage(this.pressing);
  }
  private get egg(): Egg {
    return this.puppet ?? this.sim.egg;
  }
  private get here(): Section {
    return this.level.sections[Math.min(this.sim.section, 2)]!;
  }

  private enter(mode: Mode): void {
    this.mode = mode;
    this.modeT = 0;
  }

  // ------------------------------------------------------------------ scenes

  private toTitle(): void {
    this.enter('title');
    this.pal = 2;
    this.ring = null;
    this.stork.on = false;
    this.homecoming = { step: 0, t: 0 };
    this.finale = null;
    this.sim.respawn(0);
    this.sim.limp = true;
    this.puppet = { ...this.sim.egg, x: this.nestX, y: this.nestY, ground: 0, face: 1 };
    this.actor.reset();
    this.camY = { pos: this.titleCamera(), vel: 0 };
    this.camX = { pos: this.wantX(), vel: 0 };
    this.flag = [this.save.section > 0 ? 1 : 0, this.save.section > 1 ? 1 : 0];
    this.snap();
    this.out.tune(3);
  }

  /** Leave the nest. Pressing jump on the title really is what starts all this. */
  begin(fresh: boolean): void {
    if (this.mode !== 'title') return;
    if (!fresh && this.resumable) return this.thaw(this.save);
    this.save.climb = null;
    if (fresh) this.save = { ...emptySave(), best: this.save.best, met: this.save.met };
    this.flag = [this.save.section > 0 ? 1 : 0, this.save.section > 1 ? 1 : 0];
    this.enter('plunge');
    this.puppet!.vx = 0;
    this.actor.act = { pose: 'The bird/Diving/Turning round', face: 1 };
    this.out.play('start');
    this.out.tune(0);
  }

  /** Up and down the nest, making a point. */
  private march(): void {
    const p = this.puppet!;
    const { reach, speed, stare } = MARCH;
    const across = (reach * 2) / speed;
    const lap = across + stare;
    const t = this.modeT + across / 2;
    const way = Math.floor(t / lap) % 2 ? -1 : 1;
    const along = Math.min((t % lap) / across, 1);
    p.x = this.nestX + way * reach * (along * 2 - 1);
    p.face = way;
    this.actor.act = { pose: along < 1 ? marching(t) : 'The bird/Diving/Turning round', face: way };
  }

  private plunge(): void {
    const p = this.puppet!;
    const target = this.level.sections[this.save.section]!;
    const { act } = this.actor;
    if (this.modeT < WINDUP) {
      if (this.modeT >= STARE) this.actor.act = { pose: 'The bird/Diving/Ready', face: -1 };
      return;
    }
    if (p.ground >= 0) {
      p.ground = -1;
      p.vx = -84;
      p.vy = -250;
      p.face = -1;
      p.peak = p.y;
      this.out.play('jump');
      this.puff(p.x, p.y - 4, 6);
    }
    act!.pose = p.vy < 0 ? 'The bird/Diving/Leaping' : diving(this.modeT);
    p.vy = Math.min(p.vy + 780 * DT, 1500);
    p.y += p.vy * DT;
    const settle = smoothstep((this.modeT - WINDUP - 0.5) / 1.4);
    p.x = settle <= 0 ? p.x + p.vx * DT : lerp(p.x, target.spawnX, settle * 0.05);
    p.peak = Math.min(p.peak, p.y);
    this.out.wind(clamp(p.vy / 1500, 0, 1));
    if (p.vy > 500 && Math.random() < 0.5) {
      this.dust.add({ x: p.x + Math.random() * 240 - 120, y: p.y + 160, vx: 0, vy: -200, life: 0.5, size: 3, kind: 'streak', colour: DIM, front: true });
    }
    if (p.y < target.floor) return;
    this.puppet = null;
    this.sim.respawn(this.save.section);
    this.sim.limp = true;
    this.sim.egg.x = target.spawnX;
    this.sim.egg.stun = STUCK;
    this.pal = this.save.section;
    this.anchor = target.floor;
    this.actor.reset();
    this.actor.act = { pose: stuck(0), face: 1 };
    this.kickCamera(1);
    this.out.play('splat');
    this.out.wind(0);
    this.burst(target.spawnX, target.floor, 22, 120);
    this.moult(target.spawnX, target.floor - 8, 7);
    this.freeze = 0.09;
    this.enter('wake');
  }

  private wake(): void {
    if (this.modeT < STUCK) this.actor.act!.pose = stuck(this.modeT);
    else if (this.actor.act) {
      this.actor.act = null;
      this.actor.popOut();
      this.out.play('pop');
      this.puff(this.sim.egg.x, this.sim.egg.y, 6);
    }
    if (this.modeT < 1.5) return;
    this.out.tune(this.sim.section + 1);
    const lines = this.save.met ? script.lines('The owl/Meeting again') : script.introLines(this.device);
    if (this.sim.section === 0) this.speak(this.cast.owl, lines.map((text) => ({ text })), () => {
      this.save.met = true;
      this.store();
      this.play();
    });
    else {
      this.play();
      this.greet();
    }
  }

  private play(): void {
    this.sim.limp = false;
    this.talk = null;
    this.actor.gaze = null;
    this.enter('play');
  }

  private speak(who: Speaker, pages: { text: string; then?: () => void }[], done: () => void): void {
    this.enter('talk');
    this.cast.barks.length = 0;
    this.actor.gaze = { x: who.x };
    this.talk = new Talk(who, pages, (v, ch) => this.out.chirp(v, ch), done);
  }

  private greet(): void {
    const s = this.sim.section;
    const who = [this.cast.owl, this.cast.mayor, this.cast.rooster][s]!;
    const lines = script.againLines(s);
    this.cast.say(lines[Math.floor(Math.random() * lines.length)]!, who.voice, () => Cast.beakOf(who));
    this.out.chirp(who.voice, 'a');
  }

  private bloom(x: number, y: number, to: number): void {
    this.ring = { x, y, t: 0, to };
    this.out.play('swell');
  }

  private cheer(): void {
    if (this.modeT < 0.45) return;
    const s = this.sim.section;
    if (s === 0) {
      const m = this.cast.mayor;
      this.speak(m, script.lines('The mayor/Welcome').map((text) => ({ text })), () => this.nextSection());
    } else if (s === 1) {
      const r = this.cast.rooster;
      const pages: { text: string; then?: () => void }[] = script.lines('The rooster/Before crowing').map((text) => ({ text }));
      this.speak(r, pages, () => {
        // Good morning.
        this.talk = null;
        this.cast.crowing = 1.5;
        this.out.play('crow');
        this.kickCamera(0.35);
        this.bloom(r.x, r.y - 16, 2);
        this.enter('cheer');
        this.modeT = -99;
        this.after = { at: this.t + 1.9, run: () => this.speak(r, script.lines('The rooster/After crowing').map((text) => ({ text })), () => this.nextSection()) };
      });
    }
  }

  private after: { at: number; run: () => void } | null = null;

  private nextSection(): void {
    this.sim.advance();
    this.out.tune(this.sim.section + 1);
    this.play();
  }

  private reachGoal(section: number): void {
    const e = this.sim.egg;
    this.sim.limp = true;
    this.heckler = null;
    this.out.play('goal');
    this.enter('cheer');
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * TAU;
      this.dust.add({ x: e.x, y: e.y - 8, vx: Math.cos(a) * 95, vy: Math.sin(a) * 95 - 30, gravity: 130, drag: 1.4, life: 0.9 + Math.random() * 0.4, size: 3, colour: i % 2 ? YOLK : WHITE, front: true });
    }
    if (section === 0) this.bloom(e.x, e.y - 8, 1);
    if (section === 2) return this.startEnding();
    // Bank it now: the player may leave before the bird has finished talking.
    this.save.section = section + 1;
    this.store();
  }

  // ------------------------------------------------------------------ time's up

  private startCarry(): void {
    this.enter('carry');
    this.save.rides++;
    this.store();
    const e = this.sim.egg;
    const dir = e.x > FIELD / 2 ? -1 : 1;
    this.stork = { x: e.x - dir * 260, y: e.y - 150, dir, on: true, leaving: 0, flap: 0, holding: false, better: e.y < this.lowest };
    this.lowest = Math.min(this.lowest, e.y);
    this.rideFrom = { x: this.stork.x, y: this.stork.y };
    this.heckler = null;
    this.out.play('timeout');
    this.out.tune(0);
  }
  private lowest = 0;

  private carry(): void {
    const st = this.stork;
    const e = this.sim.egg;
    const home = this.here;
    const hookX = 16 * st.dir;
    const hookY = 21;
    const reach = 1.05;
    if (!st.holding) {
      // Swoop in on a curve and meet the egg wherever it has got to.
      const u = clamp(this.modeT / reach, 0, 1);
      const k = u * u * (3 - 2 * u);
      const tx = e.x - hookX;
      const ty = e.y - hookY;
      st.x = lerp(this.rideFrom.x, tx, k);
      st.y = lerp(this.rideFrom.y, ty, k) + Math.sin(u * Math.PI) * 26;
      if (u < 1) return;
      st.holding = true;
      this.modeT = 0;
      this.rideFrom = { x: st.x, y: st.y };
      this.puppet = { ...e, ground: 0, vx: 0, vy: 0 };
      this.actor.act = { pose: 'The bird/Carried/Sulking', face: st.dir };
      this.out.play('grab');
      this.puff(e.x, e.y - 6, 5);
      this.cast.say(script.rideLine(this.save.rides, st.better), VOICES.stork, () => ({ x: this.stork.x + 6 * this.stork.dir, y: this.stork.y - 10 }), 2.8);
      this.out.chirp(VOICES.stork, 'e');
      return;
    }
    const toX = home.spawnX - hookX;
    const toY = home.floor - hookY - 16;
    const dist = Math.abs(toY - this.rideFrom.y);
    const time = clamp(dist / 640, 1.5, 3.6);
    const u = clamp((this.modeT - 0.2) / time, 0, 1);
    const k = smoothstep(u);
    st.x = lerp(this.rideFrom.x, toX, smoothstep(u)) + Math.sin(u * Math.PI * 2) * 34 * (1 - u) * Math.min(1, dist / 400);
    st.x = clamp(st.x, 12 - hookX, FIELD - 12 - hookX);
    st.y = lerp(this.rideFrom.y, toY, k) - Math.sin(clamp(this.modeT / 0.5, 0, 1) * Math.PI) * 10;
    const p = this.puppet!;
    p.x = st.x + hookX;
    p.y = st.y + hookY;
    p.face = st.dir;
    if (u < 1) return;
    // Set down, not gently.
    st.holding = false;
    st.leaving = 0.001;
    this.puppet = null;
    this.sim.respawn(this.sim.section);
    const egg = this.sim.egg;
    egg.x = p.x;
    egg.y = home.floor - 15;
    egg.peak = egg.lastGround = egg.y;
    egg.ground = -1;
    this.anchor = home.floor;
    this.actor.reset();
    this.out.play('drop');
    this.out.tune(this.sim.section + 1);
    this.play();
    this.after = { at: this.t + 0.7, run: () => this.greet() };
  }

  // ------------------------------------------------------------------ home

  private startEnding(): void {
    this.enter('ending');
    const e = this.sim.egg;
    this.puppet = { ...e, ground: 0 };
    this.out.tune(0);
    this.rideFrom = { x: this.nestX + 310, y: this.nestY - 150 };
    this.stork = { ...this.rideFrom, dir: -1, on: true, leaving: 0, flap: 0, holding: false, better: false };
    // The climb is over as far as the next visit is concerned. `this.save` keeps the numbers for the card.
    this.save.best = quicker(this.save.time, quicker(this.save.best, this.out.load().best));
    this.out.save({ ...emptySave(), best: this.save.best, met: true });
  }

  private ending(): void {
    const p = this.puppet!;
    const st = this.stork;
    const seat = this.nestX - 8;
    p.x = approach(p.x, seat, 40 * DT);
    p.vx = Math.abs(p.x - seat) > 1 ? 40 * Math.sign(seat - p.x) : 0;
    p.y = this.nestY;
    p.face = p.vx < 0 ? -1 : 1;
    const u = clamp((this.modeT - 0.5) / 1.8, 0, 1);
    if (u < 1) {
      st.x = lerp(this.rideFrom.x, this.nestX + 36, easeOut(u));
      st.y = lerp(this.rideFrom.y, this.nestY - 30, smoothstep(u));
      return;
    }
    if (st.on) {
      st.on = false;
      this.homecoming.step = 1;
      this.out.play('land', 0.5);
      this.out.tune(4);
      this.tuneAt = this.t + 0.35;
      const who: Speaker = { x: this.nestX + 26, y: this.nestY - 12, voice: VOICES.stork };
      const lines = script.storkLines(this.save.rides);
      const at = this.modeT;
      this.speak(who, lines.map((text) => ({ text })), () => {
        this.talk = null;
        this.mode = 'ending';
        this.modeT = at;
        this.homecoming = { step: 2, t: 0 };
      });
      return;
    }
    const h = this.homecoming;
    if (h.step < 2) return;
    const was = h.t;
    h.t += DT;
    const passed = (s: number): boolean => was < s && h.t >= s;
    const joy = h.t - CHEER_AT;
    // It holds itself together for as long as it can.
    if (joy < 0) this.actor.act = { pose: joy < -0.5 ? 'The bird/Diving/Turning round' : DANCE.duck, face: 1, x: joy < -0.5 || this.calm ? 0 : Math.sign(Math.sin(h.t * 50)) * 0.5 };
    if (passed(CHEER_AT)) {
      h.step = 3;
      this.out.play('cheer');
      this.kickCamera(0.7);
      if (!this.calm) this.freeze = 0.08;
      for (let i = 0; i < 40; i++) {
        const a = Math.random() * TAU;
        const v = 40 + Math.random() * 130;
        this.dust.add({ x: p.x, y: p.y - 8, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, gravity: 60, drag: 1.2, life: 1.4 + Math.random(), kind: i % 3 ? 'feather' : 'square', size: 3, colour: i % 4 ? WHITE : YOLK, front: true });
      }
    }
    if (joy >= 0) {
      // Jumping up and down for a while, and then there is dancing.
      const u = clamp((joy - DANCE_AT) / 0.45, 0, 1);
      const d = danceStep((this.t - this.tuneAt) / BEAT, this.calm);
      this.actor.act = u < 1 ? { pose: Math.floor(joy / DRAWING) % 2 ? DANCE.idle : DANCE.cheer, face: 1, x: d.x * u, up: Math.abs(Math.sin(joy * 6)) * (this.calm ? 2 : 6) }
        : { pose: DANCE[d.pose], face: d.flip ? -1 : 1, x: d.x, up: d.hop };
    }
    if (passed(CHEER_AT + 0.55)) this.out.play('home');
    if (h.step === 3 && joy > 1.25) {
      h.step = 4;
      const { time, falls, rides, best } = this.save;
      this.finale = new Finale({ seconds: time, falls, rides }, best, this.out.board ?? null, () => this.out.play('page'), () => {
        this.save = this.out.load();
        this.toTitle();
      });
    }
    if (joy > 0 && Math.random() < 0.05) {
      this.dust.add({ x: this.nestX - 100 + Math.random() * 200, y: this.camY.pos - 4, vx: 6, vy: 22, life: 8, kind: 'feather', colour: WHITE, front: true });
    }
  }

  // ------------------------------------------------------------------ the tick

  update(input: Controls): void {
    this.prev = { camX: this.camX.pos, camY: this.camY.pos, lean: this.lean.pos, eggX: this.egg.x, eggY: this.egg.y };
    if (this.freeze > 0) {
      this.freeze -= DT;
      this.latched ||= input.pressed;
      return;
    }
    const pad: Controls = { ...input, pressed: input.pressed || this.latched };
    this.latched = false;
    this.t += DT;
    this.modeT += DT;

    let forSim = IDLE;
    if (this.talk) {
      this.talk.update(DT);
      if (pad.pressed) {
        const typing = this.talk.talking;
        this.talk.press();
        if (!typing) this.out.play('page');
      }
    } else if (this.mode === 'play') forSim = pad;
    else if (this.mode === 'title' && pad.pressed && this.modeT > 0.3) {
      this.begin(false);
      if (this.paused) return;
    } else if (this.finale) {
      this.finale.update(DT, pad);
      if (!this.finale) return;
      if (this.device === 'pad') this.finale.suggest();
    }

    const e = this.sim.egg;
    const before = { y: e.y };
    const clockWas = this.sim.clock;
    const running = this.sim.running;
    this.sim.step(forSim);
    if (running) {
      this.save.time += Math.max(0, clockWas - this.sim.clock);
      this.unkept += DT;
    }
    const events = this.sim.events.splice(0);
    for (const ev of events) this.react(ev, before);

    switch (this.mode) {
      case 'title': this.march(); break;
      case 'plunge': this.plunge(); break;
      case 'wake': this.wake(); break;
      case 'cheer': this.cheer(); break;
      case 'carry': this.carry(); break;
      case 'ending': this.ending(); break;
      default:
    }
    if (this.after && this.t >= this.after.at) {
      const { run } = this.after;
      this.after = null;
      run();
    }

    // In case the tab dies without saying so.
    if (this.unkept >= 1) this.keep();

    // A tick a second at the very end.
    const whole = Math.ceil(this.sim.clock);
    if (this.sim.running && whole !== this.lastTick && whole <= 30) this.out.play('tick', whole <= 10 ? 1 : 0.35);
    this.lastTick = whole;

    if (this.stork.leaving > 0) {
      this.stork.leaving += DT;
      this.stork.x += this.stork.dir * (60 + this.stork.leaving * 220) * DT;
      this.stork.y -= (30 + this.stork.leaving * 190) * DT;
      if (this.stork.leaving > 2.2) this.stork.on = false;
    }
    if (this.stork.on) {
      const f = this.stork.flap;
      this.stork.flap += DT * (this.stork.holding ? 7.5 : 10);
      if (Math.floor(f / TAU + 0.25) !== Math.floor(this.stork.flap / TAU + 0.25)) this.out.play('flap');
    }
    if (this.ring) {
      this.ring.t += DT;
      if (this.ring.t > 1.15) {
        this.pal = this.ring.to;
        this.ring = null;
      }
    }
    const at = this.sim.section;
    if (at > 0 || this.mode === 'cheer') for (let i = 0; i < 2; i++) if (at > i || (at === i && this.mode !== 'play' && this.mode !== 'carry' && this.mode !== 'title' && this.mode !== 'plunge' && this.mode !== 'wake' && this.sim.limp)) this.flag[i] = Math.min(1, this.flag[i]! + DT * 1.6);

    const scripted = this.puppet !== null && this.mode !== 'plunge';
    this.actor.update(this.egg, DT, scripted);
    this.areaAge += DT;
    if (this.heckler && (this.heckler.age += DT) > 3) this.heckler = null;
    this.ambience();
    this.warnings();
    this.cast.update(DT, this.t, this.egg.x, this.egg.y, this.mode === 'play' && this.sim.egg.ground >= 0);
    this.dust.update(DT);
    this.moveCamera();
  }

  private react(ev: SimEvent, before: { y: number }): void {
    const e = this.sim.egg;
    if (this.puppet) return;
    this.actor.on(ev, before);
    switch (ev.kind) {
      case 'jump':
        this.out.play('jump');
        this.puff(ev.x, ev.y, 4);
        if (this.sim.running && this.sim.clock >= SECTION_SECONDS - DT * 2) this.areaAge = 0;
        break;
      case 'kick':
        this.out.play('kick');
        for (let i = 0; i < 5; i++) this.dust.add({ x: ev.x, y: ev.y + i * 2 - 4, vx: -ev.side * (20 + Math.random() * 40), vy: Math.random() * 40 - 10, life: 0.3, size: 3, colour: LINE });
        break;
      case 'land': {
        const k = clamp(ev.impact / 330, 0, 1);
        const p = this.level.plats[ev.plat]!;
        if (k > 0.12) this.out.play(p.kind === 'rope' ? 'rope' : 'land', k);
        this.puff(ev.x, ev.y, Math.round(2 + k * 7));
        // A cloud gives a little of itself away.
        if (cloudy(p)) for (let i = 0; i < 6; i++) this.dust.add({ x: ev.x + i * 3 - 7.5, y: ev.y - COVER, vx: (i - 2.5) * 13, vy: -14 - Math.random() * 22, gravity: 50, drag: 3, life: 0.35 + Math.random() * 0.3, size: 4, colour: FILL, front: true });
        if (k > 0.9) this.kickCamera(0.22);
        if (p.look === 'goose' && Math.random() < 0.5) {
          this.out.play('honk');
          this.cast.say(script.say('Birds in passing/Goose, landed on'), VOICES.goose, () => ({ x: this.sim.px[p.id]! + (p.path?.kind === 'loop' && p.path.speed > 0 ? 34 : -6), y: this.sim.py[p.id]! - 6 }), 1.1);
        }
        break;
      }
      case 'splat':
        this.out.play('splat');
        this.kickCamera(clamp(ev.fall / 500, 0.35, 0.8));
        this.burst(ev.x, ev.y, 12, 90);
        if (!this.calm) this.freeze = 0.06;
        if (ev.fall > 240) {
          this.out.play('flutter');
          this.moult(ev.x, ev.y - 6, 5);
        }
        break;
      case 'fell':
        this.save.falls++;
        if (ev.drop > 240 && this.mode === 'play') this.heckle();
        break;
      case 'step': this.out.play('step'); break;
      case 'scramble': this.out.play('scramble'); break;
      case 'bounce': {
        const p = this.level.plats[ev.plat]!;
        this.props.struck.set(ev.plat, this.t);
        const hen = p.look === 'hen';
        this.out.play(hen ? 'squawk' : 'bounce');
        this.dust.add({ x: ev.x, y: ev.y, life: 0.35, size: 22, kind: 'ring', colour: LINE });
        this.kickCamera(hen ? 0.6 : 0.18);
        if (hen) {
          if (!this.calm) this.freeze = 0.07;
          for (let i = 0; i < 9; i++) this.dust.add({ x: p.x + Math.random() * p.w, y: p.y + 6, vx: Math.random() * 120 - 60, vy: -30 - Math.random() * 60, gravity: 60, drag: 1.4, life: 1.8, kind: 'feather', colour: WHITE, front: true });
        }
        break;
      }
      case 'ouch':
        this.out.play('ouch');
        this.kickCamera(0.35);
        for (let i = 0; i < 9; i++) {
          const a = (i / 9) * TAU;
          this.dust.add({ x: ev.x, y: ev.y, vx: Math.cos(a) * 85, vy: Math.sin(a) * 85, drag: 4, life: 0.35, size: 3, colour: i % 2 ? YOLK : LINE, front: true });
        }
        break;
      case 'open': case 'shut':
        if (Math.abs(this.level.plats[ev.plat]!.y - e.y) < 110) this.out.play('shutter', ev.kind === 'shut' ? 1 : 0.5);
        break;
      case 'shake': this.out.play('shake'); break;
      case 'crumble': {
        const p = this.level.plats[ev.plat]!;
        if (Math.abs(p.y - e.y) < 200) this.out.play('crumble');
        for (let x = 3; x < p.w; x += 5) {
          this.dust.add({
            x: p.x + x, y: p.y + 2, vx: Math.random() * 40 - 20, vy: Math.random() * 20, gravity: p.look === 'wisp' ? -20 : 420,
            life: 0.7, size: 4, colour: p.look === 'wisp' ? FILL : LINE, kind: p.look === 'twig' ? 'leaf' : 'square', drag: 0.5,
          });
        }
        break;
      }
      case 'goal': this.reachGoal(ev.section); break;
      case 'timeout': this.startCarry(); break;
      default:
    }
  }

  private heckle(): void {
    if (!this.heckleOrder.length) this.heckleOrder = script.lines('Birds in passing/Sparrow, after a long fall').sort(() => Math.random() - 0.5);
    this.heckler = { text: this.heckleOrder.pop()!, age: -0.5 };
  }

  /** A few feathers come loose. */
  private moult(x: number, y: number, n: number): void {
    for (let i = 0; i < n; i++) this.dust.add({ x, y, vx: Math.random() * 110 - 55, vy: -30 - Math.random() * 60, gravity: 55, drag: 1.5, life: 1.6, kind: 'feather', colour: WHITE, front: true });
  }
  private puff(x: number, y: number, n: number): void {
    for (let i = 0; i < n; i++) {
      const d = i % 2 ? 1 : -1;
      this.dust.add({ x: x + d * 3, y: y - 1, vx: d * (16 + Math.random() * 44), vy: -Math.random() * 26, gravity: 40, drag: 5, life: 0.22 + Math.random() * 0.22, size: 3.4, colour: LINE });
    }
  }
  private burst(x: number, y: number, n: number, v: number): void {
    for (let i = 0; i < n; i++) {
      const a = Math.PI + (i / (n - 1)) * Math.PI;
      this.dust.add({ x, y: y - 2, vx: Math.cos(a) * v * (0.6 + Math.random() * 0.6), vy: Math.sin(a) * v * (0.4 + Math.random() * 0.7), gravity: 300, drag: 1.5, life: 0.4 + Math.random() * 0.4, size: 4, colour: LINE, front: true });
    }
  }
  private kickCamera(k: number): void {
    if (!this.calm) this.shake = Math.max(this.shake, k);
  }

  /** Fireflies, falling leaves, gusts you can see. */
  private ambience(): void {
    const { w, h } = this.view;
    const top = this.camY.pos;
    const left = this.camX.pos;
    const zone = this.zone(top + h / 2);
    if (this.mode === 'plunge') return;
    if (zone === 0) {
      if (Math.random() < 0.022) this.dust.add({ x: left + Math.random() * w, y: top + Math.random() * h, vx: Math.random() * 16 - 8, vy: Math.random() * 12 - 9, life: 3.5, size: 2.4, colour: YOLK });
      if (Math.random() < 0.01) this.dust.add({ x: left + Math.random() * w, y: top - 4, vx: 6, vy: 26, life: 9, kind: 'leaf', colour: DIM });
    }
    const gust = windAt(this.level.winds, this.egg.y, this.t0());
    if (this.mode !== 'title') this.out.wind(Math.min(1, Math.abs(gust) / 46) * 0.6);
    // It blows wherever there is wind on the screen, whether or not the egg is up there to feel it.
    const windy = this.level.winds.find((q) => q.y0 < top + h && q.y1 > top);
    const blowing = windy ? gale(windy, this.t0()) : 0;
    if (windy && blowing > 0.15) {
      const y = top + Math.random() * h;
      if (Math.random() < 0.34 * blowing && y > windy.y0 && y < windy.y1) {
        const dir = Math.sign(windy.force);
        this.dust.add({ x: dir > 0 ? left - 4 : left + w + 4, y, vx: dir * (260 + Math.random() * 120), vy: Math.random() * 10 - 5, life: 1.5, size: 1.7, kind: 'streak', colour: Math.random() < 0.7 ? WHITE : LINE, front: true });
      }
    } else if (zone === 2 && Math.random() < 0.006) {
      this.dust.add({ x: left + Math.random() * w, y: top - 4, vx: 8, vy: 18, life: 9, kind: 'feather', colour: WHITE });
    }
  }
  /** The noises hazards make when you are close enough to care. */
  private warnings(): void {
    const e = this.sim.egg;
    const { t } = this.sim;
    const wind = this.level.winds.find((w) => e.y > w.y0 - 60 && e.y < w.y1 + 60);
    if (wind && this.mode === 'play' && brewing(wind, t) > 0 && brewing(wind, t - DT) === 0) this.out.play('breeze');
    if (e.aloft && !this.wasAloft && this.mode === 'play') this.out.play('lift');
    this.wasAloft = e.aloft;
    for (const h of this.level.hazards) {
      if (!h.beat) continue;
      const near = this.mode === 'play' && Math.abs(h.y + h.drop - e.y) < 100;
      const on = threat(h, t) >= 0;
      if (near && on && !this.live.has(h.id)) this.out.play(h.look === 'cuckoo' ? 'cuckoo' : h.look === 'spark' ? 'zap' : 'acorn');
      if (near && h.look === 'spark' && threat(h, t + 0.9) >= 0 && threat(h, t + 0.9 - DT) < 0) this.out.play('crackle');
      if (near && h.look === 'cuckoo' && threat(h, t + CUCKOO_WARN) >= 0 && threat(h, t + CUCKOO_WARN - DT) < 0) this.out.play('whirr');
      if (on) this.live.add(h.id);
      else this.live.delete(h.id);
    }
  }
  private t0(): number {
    return this.sim.t;
  }

  /** Which section's scenery is at this height. */
  private zone(y: number): number {
    const [a, b] = this.level.sections;
    return y > a!.top ? 0 : y > b!.top ? 1 : 2;
  }

  // ------------------------------------------------------------------ camera

  private wantX(): number {
    const { w } = this.view;
    // As near to the middle as there is scenery for.
    if (this.atHome) return clamp(this.nestX - w / 2, Math.min(-MARGIN, FIELD / 2 - w / 2), Math.max(FIELD + MARGIN - w, FIELD / 2 - w / 2));
    const centre = FIELD / 2 - w / 2;
    if (w >= FIELD + 8) return centre;
    const edge = 10;
    // For the last few jumps a narrow screen looks ahead, as far as it can, to where the nest is.
    const ahead = this.sim.section === 2 && this.egg.y < this.nestY + 130 ? Math.min(this.nestX + 40 - w, this.egg.x - 28) : -edge;
    return clamp(Math.max(this.egg.x - w / 2, ahead), -edge, FIELD + edge - w);
  }

  private moveCamera(): void {
    const { h } = this.view;
    const e = this.egg;
    smoothDamp(this.camX, this.wantX(), this.atHome ? 0.7 : 0.25, DT);
    smoothDamp(this.lean, this.calm ? 0 : (this.egg.x - FIELD / 2) * LEAN, 0.45, DT);
    this.shake = Math.max(0, this.shake - DT * 2.4);

    if (this.mode === 'title') {
      this.camY.pos = this.titleCamera();
      return;
    }
    if (this.mode === 'plunge') {
      const k = smoothstep((this.modeT - WINDUP - 0.15) / 0.9);
      const floor = this.level.sections[this.save.section]!.floor;
      this.camY.pos = Math.min(lerp(this.titleCamera(), e.y - h * 0.4, k), floor - h * 0.6);
      this.camY.vel = 0;
      return;
    }
    if (this.mode === 'ending' || (this.mode === 'talk' && this.homecoming.step > 0)) {
      // Leave room above the nest for the score.
      smoothDamp(this.camY, this.nestY - (this.homecoming.step > 2 ? Math.max(h * 0.62, Math.min(h - 30, 210)) : h * 0.62), 0.7, DT);
      return;
    }
    if (this.mode === 'carry' && this.puppet) {
      smoothDamp(this.camY, e.y - h * 0.42, 0.13, DT);
      this.anchor = e.y;
      return;
    }
    // Hold still through ordinary hops; follow when a bounce or a fall leaves the comfortable band.
    if (e.ground >= 0) this.anchor = e.y;
    else if (e.y < this.anchor - 52) this.anchor = e.y + 52;
    else if (e.y > this.anchor) this.anchor = e.y;
    const falling = e.ground < 0 && e.y >= this.anchor - 1 && e.vy > 0;
    const ahead = falling ? clamp((e.vy - 120) / 210, 0, 1) * h * 0.24 : 0;
    smoothDamp(this.camY, this.framing(this.anchor, ahead), falling ? 0.13 : 0.3, DT);
  }

  /** Where the camera sits for an egg standing at `y`. */
  private framing(y: number, ahead = 0): number {
    const { h } = this.view;
    // Never look far below the forest floor, except to keep it clear of on-screen buttons.
    return Math.min(y - h * 0.6 + ahead, this.level.sections[0]!.floor + (this.thumbs ? 64 : 38) - h);
  }

  private snap(): void {
    this.anchor = this.egg.y;
    this.prev = { camX: this.camX.pos, camY: this.camY.pos, lean: this.lean.pos, eggX: this.egg.x, eggY: this.egg.y };
  }

  // ------------------------------------------------------------------ drawing

  /** Build this frame's layers, `alpha` of the way between the last two ticks. */
  draw(alpha: number): { layers: Layer[]; tint: Tint } {
    const { w, h } = this.view;
    const L = this.layers;
    const sc = this.scenery;
    const jolt = this.shake * this.shake * 5;
    const jx = Math.sin(this.t * 91) * jolt;
    const jy = Math.cos(this.t * 77) * jolt;
    const cx = lerp(this.prev.camX, this.camX.pos, alpha) + jx;
    const cy = lerp(this.prev.camY, this.camY.pos, alpha) + jy;
    const ix = Math.floor(cx);
    const iy = Math.floor(cy);
    const fx = ix - cx;
    const fy = iy - cy;

    // How far the middle of the view is from the middle of the field, and how high it is.
    const aside = cx + w / 2 - FIELD / 2;
    const middle = cy + h / 2;
    const lean = lerp(this.prev.lean, this.lean.pos, alpha);
    /** Everything in these is where it was put when it is halfway up the screen. */
    const back = (layer: Surface, src: Surface, rate: number, empty: number): Layer => {
      // Very wide screens show all there is, so there is nothing left to slide.
      const most = Math.max(0, src.w / 2 - layer.w / 2);
      const px = src.w / 2 - w / 2 + clamp(aside * rate - lean * (1 - rate), -most, most);
      const py = inSlow(middle, sc.top, rate) - h / 2 + src.oy;
      layer.window(src, Math.floor(px), Math.floor(py), empty);
      return { s: layer, x: Math.floor(px) - px, y: Math.floor(py) - py };
    };
    const backdrop = back(L.backdrop, sc.backdrop, RATES.backdrop, 0);
    const midground = back(L.midground, sc.midground, RATES.midground, CLEAR);

    const world = L.world;
    world.window(sc.world, ix + MARGIN, iy - sc.top, CLEAR);
    world.at(-ix, -iy);
    const seenTop = iy - 40;
    const seenBottom = iy + h + 40;
    for (const u of this.level.updrafts) if (u.y0 < seenBottom && u.y1 > seenTop) drawUpdraft(world, u, this.t);
    const veils = this.level.plats.filter((p) => {
      const y = this.sim.py[p.id]!;
      if (p.kind === 'still' || y > seenBottom + 60 || y < seenTop - 90) return false;
      if (cloudy(p)) return true;
      this.props.draw(world, p, this.t);
      return false;
    });
    const near = this.level.hazards.filter((q) => q.y < seenBottom && q.y + q.h + q.drop > seenTop);
    for (const q of near) if (q.look !== 'spark') drawHazard(world, q, this.sim.t);
    for (const k of this.level.socks) if (k.y < seenBottom && k.y > seenTop) drawSock(world, k, this.level.winds, this.sim.t);
    this.drawClockHands(world, seenTop, seenBottom);
    this.drawFlags(world);
    this.cast.draw(world, this.t, iy, iy + h, this.talk?.who ?? null, this.talk?.talking ?? false);
    drawDust(world, this.dust, false);
    if ((this.mode === 'ending' || this.mode === 'talk') && this.homecoming.step > 0) this.drawHome(world);

    // The player gets its own layer so it can move between the big pixels.
    const e = this.egg;
    let ex = lerp(this.prev.eggX, e.x, alpha);
    let ey = lerp(this.prev.eggY, e.y, alpha);
    if (!this.puppet && e.ground >= 0) {
      const g = this.level.plats[e.ground]!;
      if (g.path) ex = e.x - this.sim.px[g.id]! + Math.round(this.sim.px[g.id]!);
      ey = Math.round(g.path ? this.sim.py[g.id]! : e.y);
    }
    const layers: Layer[] = [backdrop, midground, { s: world, x: fx, y: fy }];
    const o = this.actor.draw(this.playerArt);
    const riding = this.stork.on && this.stork.holding;
    layers.push({ s: this.playerArt, x: ex + o.x - cx, y: ey + o.y - cy + (riding ? 2 : 0) });
    if (this.stork.on) layers.push(this.drawStorkLayer(cx, cy));

    const front = L.front;
    front.window(sc.front, ix + MARGIN, iy - sc.top, CLEAR);
    front.at(-ix, -iy);
    // Clouds, and what comes out of them, are in front of the egg.
    for (const p of veils) this.props.draw(front, p, this.t);
    for (const q of near) if (q.look === 'spark') drawHazard(front, q, this.sim.t);
    for (const g of this.level.winds) drawGust(front, g, this.sim.t, { left: Math.max(ix, -8), right: Math.min(ix + w, FIELD + 8), top: iy, bottom: iy + h });
    drawDust(front, this.dust, true);
    layers.push({ s: front, x: fx, y: fy });

    const fore = L.foreground;
    fore.clear();
    const rate = RATES.foreground;
    // Sideways it goes with the climb: sliding in from the edge would cover ledges.
    const ny = middle * rate - h / 2;
    const [kx, ky] = [ix, Math.floor(ny)];
    const seen = drawForeground(fore, this.level, (d) => ({ x: d.x - kx, y: Math.round(d.y * rate) - ky }), this.t, this.calm, { x: ex - cx, y: ey - cy - 8 });
    if (seen) layers.push({ s: fore, x: fx, y: ky - ny });

    L.hud.clear();
    L.hud.at(0, 0);
    this.drawHud(L.hud, cx, cy);
    drawCornerButtons(L.hud, this.view.w, this.mode === 'play', this.paused, this.muted);
    layers.push({ s: L.hud, x: 0, y: 0 });
    return { layers, tint: this.tint(cx, cy) };
  }

  private tint(cx: number, cy: number): Tint {
    const base: Palette = PALETTES[this.pal]!;
    const falling = this.mode === 'plunge';
    let ring: Tint['ring'] = null;
    if (this.ring) {
      const k = clamp(this.ring.t / 1.1, 0, 1);
      ring = { x: this.ring.x - cx, y: this.ring.y - cy, r: k * k * (this.view.w + this.view.h) * 0.95 + 6 * Math.min(1, this.ring.t * 12), palette: PALETTES[this.ring.to]! };
    }
    return { row: falling ? (y) => PALETTES[this.zone(cy + y)]! : () => base, ring };
  }

  private drawStorkLayer(cx: number, cy: number): Layer {
    const st = this.stork;
    const bird = drawStork(st.flap, st.holding);
    this.storkArt.clear();
    this.storkArt.blit(bird, 0, 0, { flip: st.dir < 0 });
    const ox = st.dir > 0 ? STORK_X : STORK_W - STORK_X;
    return { s: this.storkArt, x: st.x - ox - cx, y: st.y - STORK_Y - cy };
  }

  private drawClockHands(s: Surface, top: number, bottom: number): void {
    const face = clockFace(this.level);
    if (!face || face.y < top - 40 || face.y > bottom + 40) return;
    const { x, y } = face;
    // The town clock knows exactly how long you have left.
    const gone = this.sim.section === 1 ? 1 - this.sim.clock / SECTION_SECONDS : 0;
    const a = gone * TAU;
    turn(s, 'The town/Clock/Long hand', x, y, a, true);
    turn(s, 'The town/Clock/Short hand', x, y, a * 12, true);
    stand(s, 'The town/Clock/Middle', x, y + 2);
  }

  private drawFlags(s: Surface): void {
    this.level.sections.slice(1).forEach((sec, i) => {
      const x = i === 0 ? 86 : 118;
      const y = sec.floor;
      const up = easeOut(this.flag[i]!);
      stand(s, 'The town/Flag/Pole', x + 1, y);
      const fy = y - 12 - up * 27;
      // Tied to the pole on one side, so it ripples more the further out it is.
      const cloth = art('The town/Flag/Cloth');
      bend(s, 'The town/Flag/Cloth', x + 2 + cloth.w / 2, fy + 11, (u) => ({ x: 0, y: Math.sin(this.t * 6 - u * 7.6) * 1.3 * u * up }));
    });
  }

  /** The stork, seeing the player in. */
  private drawHome(s: Surface): void {
    if (this.stork.on) return;
    const pose = this.talk?.talking ? (flicker(this.t) ? 'Talking' : 'Idle 1') : this.talk ? breathe(this.t) : idle(this.t);
    stand(s, `Birds/Stork/${pose}`, this.nestX + 26, this.nestY + 2, { flip: true });
  }

  private drawHud(s: Surface, cx: number, cy: number): void {
    const { w, h } = this.view;
    if (this.mode === 'title') return this.drawTitle(s);
    const climbing = this.mode === 'play' || this.mode === 'carry' || (this.mode === 'talk' && this.homecoming.step === 0) || this.mode === 'cheer';
    if (climbing) {
      drawClock(s, w, this.sim.clock, this.sim.running || this.mode === 'carry', this.t);
      drawRail(s, w, h, this.level, this.egg.y, this.sim.section);
      if (this.mode === 'play') drawAreaName(s, w, this.sim.section, this.areaAge);
    }
    for (const b of this.cast.barks) {
      const at = b.at();
      const pop = clamp(b.age / 0.12, 0, 1) * clamp((b.life - b.age) / 0.1, 0, 1);
      if (pop > 0.1) bubble(s, b.text, 999, at.x - cx, at.y - cy, w, h, pop, false, Math.min(BUBBLE.bark, w - 34));
    }
    if (this.heckler && this.heckler.age > 0) {
      const a = this.heckler.age;
      const inn = easeOut(clamp(a / 0.25, 0, 1)) * (1 - clamp((a - 2.7) / 0.3, 0, 1));
      const bird = art(`Birds/Sparrow/${idle(a, 8)}`);
      const by = h - 6 + (1 - inn) * 26;
      enlarged(s, bird, 24 - bird.w, Math.round(by) - bird.h * 2, 2);
      if (a > 0.3 && a < 2.75) bubble(s, this.heckler.text, 999, 34, by - 22, w, h, clamp((a - 0.3) / 0.12, 0, 1), false, Math.min(BUBBLE.heckle, w - 34));
    }
    if (this.talk) {
      const who = this.talk.who;
      const tip = who.voice === VOICES.stork ? { x: who.x - 12, y: who.y - 30 } : Cast.beakOf(who);
      this.talk.draw(s, tip.x - cx, tip.y - cy, w, h, this.t);
      if (this.prompt) drawPrompt(s, w, h, this.prompt, this.thumbs !== null);
    }
    this.finale?.draw(s, w, this.nestY - this.camY.pos - 52, this.device, this.t);
    if (this.thumbs && climbing) drawThumbs(s, w, h, this.thumbs);
    this.drawToast(s);
    if (this.paused) drawPause(s, w, h, this.device);
  }

  private drawTitle(s: Surface): void {
    const { w, h } = this.view;
    const logo = art('Interface/Title/Logo');
    const bob = Math.round(Math.sin(this.t * 1.6) * 1.5);
    // In a small square window the corner buttons would be on top of it.
    const least = w < logo.w + 110 ? 32 : 8;
    const y = Math.max(least, Math.round(h * 0.2 - logo.h / 2 + 10)) + bob;
    s.blit(logo, w / 2 - logo.w / 2, y);
    drawStart(s, w, h, this.pressing, this.underway ? this.save.section : null, this.save.best, this.t);
    this.drawToast(s);
  }

  /** A word in the corner, for things like the sound being switched off. */
  note(text: string): void {
    this.toast = { text, age: 0 };
  }
  private drawToast(s: Surface): void {
    const n = this.toast;
    if (!n) return;
    n.age += 1 / 60;
    if (n.age > 1.4) this.toast = null;
    else drawNote(s, this.view.w, n.text);
  }

  /** Is there a climb to carry on with, or start over? */
  get underway(): boolean {
    return this.save.section > 0 || this.resumable;
  }
  private get resumable(): boolean {
    return this.save.climb?.level === this.levelId;
  }

  /** Write everything down, keeping any better time another tab has set since. */
  private store(climb: Climb | null = null): void {
    this.unkept = 0;
    this.save.best = quicker(this.save.best, this.out.load().best);
    this.out.save({ ...this.save, climb });
  }
  /** Write down a climb in progress. Every other moment worth keeping is stored as it happens. */
  keep(): void {
    const s = this.snapshot();
    if (s) this.store(s.climb);
  }

  /** What to hand to `thaw`, or null when nobody is climbing. */
  snapshot(): Save | null {
    if (this.mode !== 'play') return null;
    return { ...this.save, climb: this.sim.running ? { level: this.levelId, sim: storable(this.sim.save()) } : null };
  }
  /** Carry on from a snapshot, paused until the player is ready. */
  thaw(s: Save): void {
    this.save = { ...emptySave(), ...s };
    if (this.resumable) this.sim.load(this.save.climb!.sim);
    else this.sim.respawn(this.save.section);
    this.save.climb = null;
    const { y } = this.sim.egg;
    this.puppet = null;
    this.actor.reset();
    this.pal = this.save.section;
    this.flag = [this.save.section > 0 ? 1 : 0, this.save.section > 1 ? 1 : 0];
    this.camY = { pos: this.framing(y), vel: 0 };
    this.camX = { pos: this.wantX(), vel: 0 };
    this.out.tune(this.save.section + 1);
    this.snap();
    this.play();
    this.paused = true;
  }

  /** Start climbing from anywhere at all, for trying out a level. */
  startAt(section: number, x: number, y: number): void {
    this.thaw({ ...emptySave(), section, met: true });
    Object.assign(this.sim.egg, { x, y, peak: y, lastGround: y, ground: -1 });
    this.camY = { pos: this.framing(y), vel: 0 };
    this.camX = { pos: this.wantX(), vel: 0 };
    this.snap();
    this.paused = false;
  }

  /** Give up on this attempt and go back to the last checkpoint. */
  retry(): void {
    if (this.mode !== 'play') return;
    this.sim.respawn(this.sim.section);
    this.actor.reset();
    this.anchor = this.here.floor;
    this.camY = { pos: this.framing(this.here.floor), vel: 0 };
    this.snap();
    this.paused = false;
    this.keep();
  }
}
