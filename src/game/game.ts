import type { Layer, Tint } from '../engine/frame.ts';
import { approach, clamp, easeOut, lerp, smoothDamp, smoothstep, TAU } from '../engine/math.ts';
import type { Spring } from '../engine/math.ts';
import { BLUE, DIM, STONE, WHITE, WHITE_1, YOLK } from '../engine/palette.ts';
import { Particles } from '../engine/particles.ts';
import { CLEAR, Surface } from '../engine/surface.ts';
import { art, column, stand, wheel } from './art/art.ts';
import type { SpriteId } from './art/art.ts';
import { RATES } from './art/layers.ts';
import { style } from './art/style.ts';
import { BEAT as DRAWING, flicker, idle } from './art/motion.ts';
import { DANCE, marching, PLAYER_BOX, stuck } from './art/player.ts';
import { Actor } from './actor.ts';
import type { Board, Part } from './board.ts';
import { Cast, VOICES } from './cast.ts';
import { BEAT, danceStep } from './dance.ts';
import { Finale } from './finale.ts';
import { drawAreaName, drawCornerButtons, drawCurtain, drawNote, drawPause, drawPrompt, drawRail, drawStart, drawThumbs } from './hud.ts';
import { buildLevel, firstClimb } from './level/index.ts';
import { FIELD } from './level/types.ts';
import type { Level, Section } from './level/types.ts';
import { MARGIN } from './level/builder.ts';
import { coloursAt } from './palettes.ts';
import { drawForeground } from './paint/decor.ts';
import { drawDust } from './paint/dust.ts';
import { drawHazard, drawUpdraft } from './paint/hazards.ts';
import { drawGust, drawSock } from './paint/wind.ts';
import { cloudy, COVER } from './paint/kit.ts';
import { Props } from './paint/props.ts';
import { NAME_BOARD } from './paint/town.ts';
import { inSlow, paintScenery } from './paint/scenery.ts';
import type { Scenery } from './paint/scenery.ts';
import * as script from './script.ts';
import type { Device } from './script.ts';
import { brewing, gale, Sim, threat, windAt } from './sim.ts';
import type { Controls, Egg, SimEvent, SimSnapshot } from './sim.ts';
import type { Muted } from './sound.ts';
import { BUBBLE, bubble, findSpot, Talk } from './talk.ts';
import type { Patch, Speaker, Spot, Voice } from './talk.ts';
import { CUCKOO_WARN, DT } from './tuning.ts';

export type SoundName =
  | 'jump' | 'kick' | 'land' | 'splat' | 'step' | 'bounce' | 'shake' | 'crumble' | 'mend' | 'scramble'
  | 'flutter' | 'knock' | 'goal' | 'swell' | 'crow' | 'flap' | 'page'
  | 'cheer' | 'home' | 'pop' | 'rope' | 'start'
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
  /** Seconds spent climbing so far, failed attempts included. Still the finished time throughout the ending. */
  time: number;
  falls: number;
  /** The time and jumps in each of the three climbs so far. */
  parts: Part[];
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

export const emptySave = (): Save => ({ section: 0, best: 0, time: 0, falls: 0, parts: [0, 1, 2].map(() => ({ seconds: 0, jumps: 0 })), met: false, climb: null });

/** The three climbs, unless they do not add up to the whole because some of it was before they were counted. */
const partsOf = ({ parts, time }: Save): Part[] | null => (Math.abs(parts.reduce((n, p) => n + p.seconds, 0) - time) < 0.001 ? parts : null);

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

type Mode = 'title' | 'plunge' | 'wake' | 'talk' | 'play' | 'cheer' | 'ending' | 'done';

/** Seconds from the end of the lodger's speech until the bird is beside itself, and from then until it dances. */
const CHEER_AT = 1;
const DANCE_AT = 1.7;

/** How far it marches either side of the middle of the nest, how fast, and how long it stares from each end. */
const MARCH = { reach: 4, speed: 26, stare: 0.5 };
/** The corner you have been left, from the middle of the nest, and the lamp beside it. */
const CORNER = -21;
const LAMP = -39;
/** Where the lodger sits, how far he backs up to shove you, and where he budges up to at the end. */
const [SITS, SHOVES, BUDGED] = [24, 11, 35];
/** When your mattress comes down, in seconds after you do. */
const MATTRESS_AT = 1;
/**
 * What goes over the side with you: when it turns up, in seconds from the button, how far to one side, where on the
 * screen from you, and how fast it goes past. Light things are left behind and heavy ones overtake.
 */
const LOST: readonly (readonly [SpriteId, number, number, number, number])[] = [
  ['The sky/Leaf/Blown', 0.9, 46, 70, -95], ['The sky/Kite/Flying', 1.1, -62, 90, -70], ['The sky/Leaf/Blown', 1.5, -34, 120, -110],
  ['The town/Washing/Sheet', 2.3, 58, 110, -120], ['The town/Washing/Shirt', 2.6, -48, 120, -105], ['The town/Washing/Sheet', 3, -70, 130, -130],
  ['The tree/Hanging nest/Swinging', 2.9, 40, -150, 130], ['The woods/Log/Fallen', 3.6, -56, -150, 170], ['The woods/Chest of drawers/Emptied', 4, 62, -150, 150],
];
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
  /** Where the page being said goes, in the world. */
  private page: { text: string; spot: Spot } | null = null;
  private toast: { text: string; age: number } | null = null;
  private pal = 2;
  private ring: { x: number; y: number; t: number; to: number } | null = null;
  private areaAge = 99;
  private flag = [0, 0];
  /** Seconds of climbing since it was last written down. */
  private unkept = 0;
  private live = new Set<number>();
  private wasAloft = false;
  /** Whoever is in your nest: how far he sits from the middle of it, and how long since he shoved you. */
  private lodger = { x: SITS, since: 9 };
  /** The last scene. Step 1 is the lodger's speech, and everything after that is joy. */
  private homecoming = { step: 0, t: 0 };
  /** When the tune at home began, so the dance can keep time with it. */
  private tuneAt = 0;
  /** The card at the end, once it is up. */
  finale: Finale | null = null;

  constructor(out: Outside, level = style.short ? firstClimb() : buildLevel()) {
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
    this.cast.findRoom = (text, beak) => this.findRoom(text, beak, BUBBLE.bark);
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
    // With only the one climb, it starts and ends on the ground.
    if (style.short) return this.level.sections[0]!.floor;
    return this.level.sections[2]!.top;
  }
  /** The middle of the nest. */
  private get nestX(): number {
    if (style.short) return FIELD / 2;
    const p = this.level.plats.find((q) => q.goal === 2)!;
    return p.x + p.w / 2;
  }
  /** On the title and at the end, when the nest is the middle of the picture. */
  private get atHome(): boolean {
    return this.mode === 'title' || this.mode === 'ending' || (this.mode === 'talk' && this.homecoming.step > 0);
  }
  private titleCamera(): number {
    if (style.short) return this.framing(this.nestY);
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
    this.pal = style.short ? 0 : 2;
    this.ring = null;
    this.lodger = { x: SITS, since: 9 };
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
    this.out.tune(style.short ? 1 : 3);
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
    this.actor.act = { pose: 'The bird/Idle/Idle 1', face: 1 };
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
    p.x = this.nestX + CORNER + way * reach * (along * 2 - 1);
    p.face = way;
    this.actor.act = { pose: along < 1 ? marching(t) : 'The bird/Idle/Idle 1', face: way };
  }

  private plunge(): void {
    const p = this.puppet!;
    const target = this.level.sections[this.save.section]!;
    const { act } = this.actor;
    if (this.modeT < WINDUP) {
      if (this.modeT >= STARE) {
        this.actor.act = { pose: 'The bird/Landing/Crouched', face: -1 };
        // You were about to jump. He gets there first.
        this.lodger.x = lerp(SITS, SHOVES, (this.modeT - STARE) / (WINDUP - STARE));
      }
      return;
    }
    if (p.ground >= 0) {
      p.ground = -1;
      this.lodger.since = 0;
      // From the ground it has to get over the owl as well.
      p.vx = style.short ? -117 : -84;
      p.vy = style.short ? -300 : -250;
      p.face = -1;
      p.peak = p.y;
      this.out.play('jump');
      this.puff(p.x, p.y - 4, 6);
    }
    act!.pose = p.vy < 0 ? 'The bird/Jumping/Up' : 'The bird/Diving/Diving';
    p.vy = Math.min(p.vy + 780 * DT, 1500);
    p.y += p.vy * DT;
    const settle = style.short ? 0 : smoothstep((this.modeT - WINDUP - 0.5) / 1.4);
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
    if (!style.short && this.sim.section === 0 && this.modeT >= MATTRESS_AT && this.modeT - DT < MATTRESS_AT) {
      this.out.play('splat', 0.6);
      this.kickCamera(0.5);
      this.moult(34, this.level.sections[0]!.floor - 8, 9);
    }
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
    this.page = null;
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
    if (style.short) {
      this.talk = null;
      this.out.tune(4);
      return this.enter('done');
    }
    this.sim.advance();
    this.out.tune(this.sim.section + 1);
    this.play();
  }

  /** What flies when there is something to be pleased about. In 8-bit it is feathers, because yellow is for lamps. */
  private confetti(other: boolean): { kind: 'feather' | 'square'; colour: number } {
    return style.bits === 8 ? { kind: 'feather', colour: other ? STONE[2] : WHITE } : { kind: 'square', colour: other ? YOLK : WHITE };
  }

  private reachGoal(section: number): void {
    const e = this.sim.egg;
    this.sim.limp = true;
    this.out.play('goal');
    this.enter('cheer');
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * TAU;
      this.dust.add({ x: e.x, y: e.y - 8, vx: Math.cos(a) * 95, vy: Math.sin(a) * 95 - 30, gravity: 130, drag: 1.4, life: 0.9 + Math.random() * 0.4, size: 3, ...this.confetti(i % 2 === 1), front: true });
    }
    if (style.short) return this.out.save({ ...emptySave(), met: true });
    if (section === 0) this.bloom(e.x, e.y - 8, 1);
    if (section === 2) return this.startEnding();
    // Bank it now: the player may leave before the bird has finished talking.
    this.save.section = section + 1;
    this.store();
  }

  // ------------------------------------------------------------------ home

  private startEnding(): void {
    this.enter('ending');
    const e = this.sim.egg;
    this.puppet = { ...e, ground: 0 };
    this.out.tune(0);
    this.noticedFor = 0;
    // The climb is over as far as the next visit is concerned. `this.save` keeps the numbers for the card.
    this.save.best = quicker(this.save.time, quicker(this.save.best, this.out.load().best));
    this.out.save({ ...emptySave(), best: this.save.best, met: true });
  }

  /** Seconds since somebody noticed you were back. */
  private noticedFor = 0;

  private ending(): void {
    const p = this.puppet!;
    const seat = this.nestX + CORNER;
    p.x = approach(p.x, seat, 40 * DT);
    p.vx = Math.abs(p.x - seat) > 1 ? 40 * Math.sign(seat - p.x) : 0;
    p.y = this.nestY;
    p.face = p.vx < 0 ? -1 : 1;
    const u = clamp((this.modeT - 0.5) / 1.8, 0, 1);
    this.lodger.x = lerp(SITS, BUDGED, smoothstep(u));
    if (u < 1) return;
    if (this.homecoming.step === 0) {
      this.homecoming.step = 1;
      this.out.play('land', 0.5);
      this.out.tune(4);
      this.tuneAt = this.t + 0.35;
      const who: Speaker = { x: this.nestX + this.lodger.x + 27, y: this.nestY - 21, voice: VOICES.lodger };
      const lines = script.lines('The lodger/Welcome home');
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
    if (joy < 0) this.actor.act = { pose: joy < -0.5 ? 'The bird/Idle/Idle 1' : DANCE.duck, face: 1, x: joy < -0.5 || this.calm ? 0 : Math.sign(Math.sin(h.t * 50)) * 0.5 };
    if (passed(CHEER_AT)) {
      h.step = 3;
      this.out.play('cheer');
      this.kickCamera(0.7);
      if (!this.calm) this.freeze = 0.08;
      for (let i = 0; i < 40; i++) {
        const a = Math.random() * TAU;
        const v = 40 + Math.random() * 130;
        this.dust.add({ x: p.x, y: p.y - 8, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, gravity: 60, drag: 1.2, life: 1.4 + Math.random(), size: 3, ...(style.bits === 8 ? this.confetti(i % 4 === 0) : { kind: i % 3 ? 'feather' as const : 'square' as const, colour: i % 4 ? WHITE : YOLK }), front: true });
      }
    }
    if (joy >= 0) {
      // Jumping up and down for a while, and then there is dancing.
      const u = clamp((joy - DANCE_AT) / 0.45, 0, 1);
      const d = danceStep((this.t - this.tuneAt) / BEAT, this.calm);
      this.actor.act = u < 1 ? { pose: Math.floor(joy / DRAWING) % 2 ? DANCE.idle : DANCE.cheer, face: 1, x: d.x * u, up: Math.abs(Math.sin(joy * 6)) * (this.calm ? 2 : 6) }
        : { pose: DANCE[d.pose], face: d.flip ? -1 : 1, x: d.x, up: d.hop };
    }
    if (this.finale) {
      // Somebody has noticed. Stand still and be fed.
      this.noticedFor += DT;
      this.actor.act = { pose: 'The bird/Idle/Idle 1', face: 1 };
    }
    if (passed(CHEER_AT + 0.55)) this.out.play('home');
    if (h.step === 3 && joy > 1.25) {
      h.step = 4;
      const { time, falls, best } = this.save;
      this.finale = new Finale({ seconds: time, falls, parts: partsOf(this.save) }, best, this.out.board ?? null, () => this.out.play('page'), () => {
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
    } else if (this.mode === 'done' && pad.pressed && this.modeT > 0.6) {
      this.out.play('page');
      this.save = this.out.load();
      return this.toTitle();
    } else if (this.finale) {
      this.finale.update(DT, pad);
      if (!this.finale) return;
      if (this.device === 'pad') this.finale.suggest();
    }

    const e = this.sim.egg;
    const before = { y: e.y };
    const clockWas = this.sim.clock;
    const running = this.sim.running;
    const part = this.save.parts[this.sim.section];
    this.sim.step(forSim);
    if (running) {
      const spent = Math.max(0, this.sim.clock - clockWas);
      this.save.time += spent;
      if (part) part.seconds += spent;
      this.unkept += DT;
    }
    const events = this.sim.events.splice(0);
    // Kicking off a wall is a jump too, as far as whoever pressed the button is concerned.
    if (part && this.mode === 'play') part.jumps += events.filter((ev) => ev.kind === 'jump' || ev.kind === 'kick').length;
    for (const ev of events) this.react(ev, before);

    switch (this.mode) {
      case 'title': this.march(); break;
      case 'plunge': this.plunge(); break;
      case 'wake': this.wake(); break;
      case 'cheer': this.cheer(); break;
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

    this.lodger.since += DT;
    // With the nest to himself, he settles back over the rim.
    if (this.mode === 'plunge' && this.lodger.since > 0.4 && this.lodger.since < 1) this.lodger.x = approach(this.lodger.x, SITS, 65 * DT);
    if (this.ring) {
      this.ring.t += DT;
      if (this.ring.t > 1.15) {
        this.pal = this.ring.to;
        this.ring = null;
      }
    }
    const at = this.sim.section;
    if (at > 0 || this.mode === 'cheer') for (let i = 0; i < 2; i++) if (at > i || (at === i && this.mode !== 'play' && this.mode !== 'title' && this.mode !== 'plunge' && this.mode !== 'wake' && this.sim.limp)) this.flag[i] = Math.min(1, this.flag[i]! + DT * 1.6);

    const scripted = this.puppet !== null && this.mode !== 'plunge';
    this.actor.update(this.egg, DT, scripted);
    this.areaAge += DT;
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
        if (this.sim.running && this.sim.clock <= DT * 2) this.areaAge = 0;
        break;
      case 'kick':
        this.out.play('kick');
        for (let i = 0; i < 5; i++) this.dust.add({ x: ev.x, y: ev.y + i * 2 - 4, vx: -ev.side * (20 + Math.random() * 40), vy: Math.random() * 40 - 10, life: 0.3, size: 3, colour: WHITE_1 });
        break;
      case 'land': {
        const k = clamp(ev.impact / 330, 0, 1);
        const p = this.level.plats[ev.plat]!;
        if (k > 0.12) this.out.play(p.kind === 'rope' ? 'rope' : 'land', k);
        this.puff(ev.x, ev.y, Math.round(2 + k * 7));
        // A cloud gives a little of itself away.
        if (cloudy(p)) for (let i = 0; i < 6; i++) this.dust.add({ x: ev.x + i * 3 - 7.5, y: ev.y - COVER, vx: (i - 2.5) * 13, vy: -14 - Math.random() * 22, gravity: 50, drag: 3, life: 0.35 + Math.random() * 0.3, size: 4, colour: WHITE_1, front: true });
        if (k > 0.9) this.kickCamera(0.22);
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
        break;
      case 'step': this.out.play('step'); break;
      case 'scramble': this.out.play('scramble'); break;
      case 'bounce': {
        this.props.struck.set(ev.plat, this.t);
        this.out.play('bounce');
        this.dust.add({ x: ev.x, y: ev.y, life: 0.35, size: 22, kind: 'ring', colour: WHITE_1 });
        this.kickCamera(0.18);
        break;
      }
      case 'ouch':
        this.out.play('ouch');
        this.kickCamera(0.35);
        for (let i = 0; i < 9; i++) {
          const a = (i / 9) * TAU;
          this.dust.add({ x: ev.x, y: ev.y, vx: Math.cos(a) * 85, vy: Math.sin(a) * 85, drag: 4, life: 0.35, size: 3, colour: i % 2 ? (style.bits === 8 ? STONE[2] : YOLK) : WHITE_1, front: true });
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
            life: 0.7, size: 4, colour: p.look === 'wisp' ? WHITE : WHITE_1, kind: p.look === 'twig' ? 'leaf' : 'square', drag: 0.5,
          });
        }
        break;
      }
      case 'goal': this.reachGoal(ev.section); break;
      default:
    }
  }

  /** A few feathers come loose. */
  private moult(x: number, y: number, n: number): void {
    for (let i = 0; i < n; i++) this.dust.add({ x, y, vx: Math.random() * 110 - 55, vy: -30 - Math.random() * 60, gravity: 55, drag: 1.5, life: 1.6, kind: 'feather', colour: WHITE, front: true });
  }
  private puff(x: number, y: number, n: number): void {
    for (let i = 0; i < n; i++) {
      const d = i % 2 ? 1 : -1;
      this.dust.add({ x: x + d * 3, y: y - 1, vx: d * (16 + Math.random() * 44), vy: -Math.random() * 26, gravity: 40, drag: 5, life: 0.22 + Math.random() * 0.22, size: 3.4, colour: WHITE_1 });
    }
  }
  private burst(x: number, y: number, n: number, v: number): void {
    for (let i = 0; i < n; i++) {
      const a = Math.PI + (i / (n - 1)) * Math.PI;
      this.dust.add({ x, y: y - 2, vx: Math.cos(a) * v * (0.6 + Math.random() * 0.6), vy: Math.sin(a) * v * (0.4 + Math.random() * 0.7), gravity: 300, drag: 1.5, life: 0.4 + Math.random() * 0.4, size: 4, colour: WHITE_1, front: true });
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
      if (style.bits === 8) {
        if (Math.random() < 0.008) this.dust.add({ x: left + Math.random() * w, y: top - 4, vx: 6, vy: 22, life: 9, kind: 'feather', colour: WHITE });
      } else if (Math.random() < 0.022) this.dust.add({ x: left + Math.random() * w, y: top + Math.random() * h, vx: Math.random() * 16 - 8, vy: Math.random() * 12 - 9, life: 3.5, size: 2.4, colour: YOLK });
      if (style.bits !== 8 && Math.random() < 0.01) this.dust.add({ x: left + Math.random() * w, y: top - 4, vx: 6, vy: 26, life: 9, kind: 'leaf', colour: DIM });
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
        this.dust.add({ x: dir > 0 ? left - 4 : left + w + 4, y, vx: dir * (260 + Math.random() * 120), vy: Math.random() * 10 - 5, life: 1.5, size: 1.7, kind: 'streak', colour: STONE[2], front: true });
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
    return clamp(this.egg.x - w / 2, -edge, FIELD + edge - w);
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
      this.camY.pos = style.short ? this.titleCamera() : Math.min(lerp(this.titleCamera(), e.y - h * 0.4, k), floor - h * 0.6);
      this.camY.vel = 0;
      return;
    }
    if (this.mode === 'ending' || (this.mode === 'talk' && this.homecoming.step > 0)) {
      // Leave room above the nest for the score.
      smoothDamp(this.camY, this.nestY - (this.homecoming.step > 2 ? Math.max(h * 0.62, Math.min(h - 30, 210)) : h * 0.62), 0.7, DT);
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

  // ------------------------------------------------------------------ speech bubbles

  /** What a bubble should not cover: whatever can be stood on, kicked or hurt by, and whoever is about. */
  inTheWay(view: { x: number; y: number; w: number; h: number }): Patch[] {
    const { level } = this;
    const e = this.egg;
    const out: Patch[] = [];
    /** From `top` to `bottom`. The nearer it is to being the next jump, the more it matters. */
    const add = (x: number, top: number, w: number, bottom: number, matters = bottom > e.y - 90 && top < e.y + 30 ? 2 : 1): void => {
      if (top < view.y + view.h && bottom > view.y) out.push({ x, y: top, w, h: bottom - top, matters });
    };
    for (const p of level.plats) {
      if (p.look === 'floor' || p.look === 'edge') continue;
      let [x0, x1, y0, y1] = [p.x, p.x + p.w, p.y, p.y + (p.solid ? p.h : 8 + p.sag)];
      const { path } = p;
      if (path?.kind === 'sway') [x0, x1, y0, y1] = [x0 - path.ax, x1 + path.ax, y0 - path.ay, y1 + path.ay];
      else if (path?.kind === 'loop') [x0, x1, y0] = [path.x0, path.x1, y0 - path.climb];
      else if (path?.kind === 'lift') y0 -= path.rise;
      else if (path?.kind === 'fall') y1 += path.drop;
      // And room for somebody to be seen standing on it.
      add(x0, y0 - 16, x1 - x0, y1);
    }
    for (const q of level.hazards) add(q.x, q.y, q.w, q.y + q.h + q.drop);
    for (const u of level.updrafts) add(u.x0, u.y0, u.x1 - u.x0, u.y1);
    const picture = (id: SpriteId, x: number, y: number): void => add(x - art(id).w / 2, y - art(id).h, art(id).w, y);
    for (const d of level.decor) if (d.art.includes('/Signpost/')) picture(d.art as SpriteId, d.x, d.y);
    picture(NAME_BOARD.art, NAME_BOARD.x, level.sections[1]!.floor - NAME_BOARD.up);
    // Drawn a good deal smaller in 8-bit.
    const [wide, tall] = style.bits === 8 ? [16, 18] : [24, 28];
    add(e.x - wide / 2, e.y - tall, wide, e.y, 8);
    // At home there is the lodger, with somebody on his head.
    if (this.homecoming.step > 0) add(this.nestX + this.lodger.x - 32, this.nestY - 44, 64, this.nestY + 10, 8);
    return out;
  }

  /** What the camera is about to settle on, which is what will be on the screen for most of the time a bubble is up. */
  get ahead(): { x: number; y: number; w: number; h: number } {
    return { x: this.wantX(), y: this.framing(this.anchor), ...this.view };
  }

  /** Where a bubble for somebody with their beak at `beak` should go, in the world. */
  private findRoom(text: string, beak: { x: number; y: number }, width: number): Spot {
    const view = this.ahead;
    const { w, h } = view;
    const over: Patch[] = [{ x: view.x + w - 90, y: view.y, w: 90, h: 32, matters: 4 }];
    if (this.prompt || this.thumbs) over.push({ x: view.x, y: view.y + h - (this.thumbs ? 64 : 29), w, h: 64, matters: 4 });
    return findSpot(text, Math.min(width, w - 34), beak, view, [...over, ...this.inTheWay(view)]);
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
      return { s: layer, x: 0, y: 0 };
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
      // A branch that sticks out from behind the title looks like part of a letter.
      if (style.short && this.mode === 'title' && this.behindLogo(p.x - ix, y - iy, p.w)) return false;
      this.props.draw(world, p, this.t);
      return false;
    });
    const near = this.level.hazards.filter((q) => q.y < seenBottom && q.y + q.h + q.drop > seenTop);
    for (const q of near) if (q.look !== 'spark') drawHazard(world, this.level, q, this.sim.t);
    for (const k of this.level.socks) if (k.y < seenBottom && k.y > seenTop) drawSock(world, k, this.level.winds, this.sim.t);
    this.drawFlags(world);
    this.cast.draw(world, this.t, iy, iy + h, this.talk?.who ?? null, this.talk?.talking ?? false);
    drawDust(world, this.dust, false);
    if (!style.short) {
      this.drawMattress(world);
      if (this.mode === 'plunge') this.drawLost(world);
      this.drawHome(world);
    }

    // Every layer is on the one grid of pixels, and so is the player.
    const e = this.egg;
    let ex = lerp(this.prev.eggX, e.x, alpha);
    let ey = lerp(this.prev.eggY, e.y, alpha);
    if (!this.puppet && e.ground >= 0) {
      const g = this.level.plats[e.ground]!;
      if (g.path) ex = e.x - this.sim.px[g.id]! + Math.round(this.sim.px[g.id]!);
      ey = Math.round(g.path ? this.sim.py[g.id]! : e.y);
    }
    const layers: Layer[] = [backdrop, midground, { s: world, x: 0, y: 0 }];
    const o = this.actor.draw(this.playerArt);
    // On the ground it keeps its place on the ground. In the air it keeps its place on the screen, or it would shiver.
    const fixed = e.ground >= 0 && !this.puppet;
    const on = (at: number, cam: number, whole: number): number => (fixed ? Math.round(at) - whole : Math.round(at - cam));
    layers.push({ s: this.playerArt, x: on(ex, cx, ix) + Math.round(o.x), y: on(ey, cy, iy) + Math.round(o.y) });

    const front = L.front;
    front.window(sc.front, ix + MARGIN, iy - sc.top, CLEAR);
    front.at(-ix, -iy);
    // Clouds, and what comes out of them, are in front of the egg.
    for (const p of veils) this.props.draw(front, p, this.t);
    for (const q of near) if (q.look === 'spark') drawHazard(front, this.level, q, this.sim.t);
    for (const g of this.level.winds) drawGust(front, g, this.sim.t, { left: Math.max(ix, -8), right: Math.min(ix + w, FIELD + 8), top: iy, bottom: iy + h });
    drawDust(front, this.dust, true);
    layers.push({ s: front, x: 0, y: 0 });

    const fore = L.foreground;
    fore.clear();
    const rate = RATES.foreground;
    // Sideways it goes with the climb: sliding in from the edge would cover ledges.
    const ny = middle * rate - h / 2;
    const [kx, ky] = [ix, Math.floor(ny)];
    const seen = style.planes > 0 && drawForeground(fore, this.level, (d) => ({ x: d.x - kx, y: Math.round(d.y * rate) - ky }), this.t, this.calm, { x: ex - cx, y: ey - cy - 8 });
    if (seen) layers.push({ s: fore, x: 0, y: 0 });

    L.hud.clear();
    L.hud.at(0, 0);
    this.drawHud(L.hud, cx, cy);
    drawCornerButtons(L.hud, this.view.w, this.mode === 'play', this.paused, this.muted);
    layers.push({ s: L.hud, x: 0, y: 0 });
    return { layers, tint: this.tint(cx, cy) };
  }

  private tint(cx: number, cy: number): Tint {
    const tall = this.view.h;
    const falling = this.mode === 'plunge';
    let ring: Tint['ring'] = null;
    // The oldest machines changed every colour at once.
    const changed = this.ring && !style.dots ? (this.ring.t > 0.35 ? this.ring.to : this.pal) : null;
    if (changed !== null) return { row: (y) => coloursAt(changed, y, tall), ring };
    if (this.ring) {
      const k = clamp(this.ring.t / 1.1, 0, 1);
      const { to } = this.ring;
      ring = { x: this.ring.x - cx, y: this.ring.y - cy, r: k * k * (this.view.w + this.view.h) * 0.95 + 6 * Math.min(1, this.ring.t * 12), row: (y) => coloursAt(to, y, tall) };
    }
    return { row: (y) => coloursAt(falling ? this.zone(cy + y) : this.pal, y, tall), ring };
  }

  private drawFlags(s: Surface): void {
    this.level.sections.slice(1).forEach((sec, i) => {
      const x = i === 0 ? 86 : 104;
      const y = sec.floor;
      const up = easeOut(this.flag[i]!);
      stand(s, 'The town/Flag/Pole', x + 1, y);
      const board = up > 0.5 ? 'The town/Flag/Sold' : 'The town/Flag/Cloth';
      stand(s, board, x - 1 - art(board).w / 2, y - 20);
    });
  }

  /** Your mattress, which left later than you did. */
  private drawMattress(s: Surface): void {
    if (this.mode === 'plunge') return;
    const late = this.mode === 'wake' && this.sim.section === 0 ? Math.max(0, MATTRESS_AT - this.modeT) : 0;
    stand(s, 'The woods/Mattress/Yours', 23, this.level.sections[0]!.floor + 1 - late * 900);
  }

  /** Everything else you own, on its way down with you. */
  private drawLost(s: Surface): void {
    const p = this.puppet!;
    for (const [id, at, aside, from, speed] of LOST) {
      const t = this.modeT - at;
      if (t > 0 && Math.abs(from + speed * t) < 300) wheel(s, id, p.x + aside, p.y + from + speed * t, speed > 0 ? Math.floor(t * 2) : 0);
    }
  }

  /** Your nest, as you left it: the lamp, the furniture, the lodger, and one of your parents bringing him his dinner. */
  private drawHome(s: Surface): void {
    const { nestX: x, nestY: y } = this;
    const { mode, lodger } = this;
    const before = mode === 'title' || (mode === 'plunge' && this.modeT < WINDUP);
    if (mode === 'title') {
      const top = Math.round(this.camY.pos) + this.logoY() + art('Interface/Title/Logo').h - 1;
      column(s, 'The town/Strut/Wooden', x + 2, top, y);
    }
    if (before || mode === 'plunge') {
      // It goes over the back when he shoves you.
      const t = before ? 0 : lodger.since;
      wheel(s, 'The woods/Chest of drawers/Emptied', x + 4 - t * 200, y - 15 - t * 90 + t * t * 500, -Math.floor(t * 6));
    }
    const noticed = this.finale !== null;
    stand(s, 'The sky/Lamp/Standing', x + LAMP, y + 3, noticed ? { solid: BLUE } : {});
    const speaking = this.homecoming.step === 1 && this.talk !== null;
    const open = !speaking && !noticed && idle(this.t) === 'Idle 2';
    const pose = lodger.since < 0.6 ? 'Heaving' : speaking ? (this.talk!.talking && flicker(this.t) ? 'Talking' : 'Idle 1') : noticed ? 'Idle 1' : idle(this.t);
    stand(s, `Birds/Lodger/${pose}`, x + lodger.x, y + 10);
    // Up on his head, until the card comes up. Then down to you.
    const u = noticed ? clamp(this.noticedFor / 0.5, 0, 1) : 0;
    const at = { x: lerp(x + lodger.x + 9, x - 4, u), y: lerp(y - 28, y, u) - Math.sin(u * Math.PI) * 14 };
    const feeding = noticed ? u === 1 && flicker(this.t / 4) : open;
    stand(s, `Birds/Parent/${feeding ? 'Feeding' : idle(this.t, noticed ? 0 : 2)}`, at.x, at.y, { flip: noticed });
  }

  private drawHud(s: Surface, cx: number, cy: number): void {
    const { w, h } = this.view;
    if (this.mode === 'title') return this.drawTitle(s);
    const climbing = this.mode === 'play' || (this.mode === 'talk' && this.homecoming.step === 0) || this.mode === 'cheer';
    if (climbing) {
      drawRail(s, w, h, this.level, this.egg.y, this.sim.section);
      if (this.mode === 'play') drawAreaName(s, w, h, this.sim.section, this.areaAge);
    }
    for (const b of this.cast.barks) {
      const at = b.at();
      const pop = clamp(b.age / 0.12, 0, 1) * clamp((b.life - b.age) / 0.1, 0, 1);
      if (pop > 0.1) bubble(s, b.text, 999, at.x - cx, at.y - cy, w, h, pop, false, Math.min(BUBBLE.bark, w - 34), { ...b.spot, x: b.spot.x - cx, y: b.spot.y - cy });
    }
    if (this.talk) {
      const who = this.talk.who;
      const tip = who.voice === VOICES.lodger ? { x: who.x, y: who.y } : Cast.beakOf(who);
      const text = this.saying;
      if (text && this.page?.text !== text) this.page = { text, spot: this.findRoom(text, tip, BUBBLE.talk) };
      const at = this.page?.spot;
      this.talk.draw(s, tip.x - cx, tip.y - cy, w, h, this.t, at && { ...at, x: at.x - cx, y: at.y - cy });
      if (this.prompt) drawPrompt(s, w, h, this.prompt, this.thumbs !== null);
    }
    this.finale?.draw(s, w, this.nestY - this.camY.pos - 52, this.device, this.t);
    if (this.mode === 'done') drawCurtain(s, w, h, this.device, { seconds: this.save.time, falls: this.save.falls, jumps: this.save.parts[0]?.jumps ?? 0 }, this.t);
    if (this.thumbs && climbing) drawThumbs(s, w, h, this.thumbs);
    this.drawToast(s);
    if (this.paused) drawPause(s, w, h, this.device);
  }

  /** How far down the title goes. */
  private logoY(): number {
    const { w, h } = this.view;
    const logo = art('Interface/Title/Logo');
    // In a small square window the corner buttons would be on top of it.
    return Math.max(w < logo.w + 110 ? 32 : 8, Math.round(h * 0.2 - logo.h / 2 + 10));
  }
  private behindLogo(x: number, y: number, w: number): boolean {
    const logo = art('Interface/Title/Logo');
    const [left, top] = [this.view.w / 2 - logo.w / 2, this.logoY()];
    return x < left + logo.w + 4 && x + w > left - 4 && y < top + logo.h + 4 && y > top - 12;
  }

  private drawTitle(s: Surface): void {
    const { w, h } = this.view;
    const logo = art('Interface/Title/Logo');
    const bob = style.short && style.bits !== 8 ? Math.round(Math.sin(this.t * 1.6) * 1.5) : 0;
    s.blit(logo, w / 2 - logo.w / 2, this.logoY() + bob);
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
