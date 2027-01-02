export type InputDevice = 'keys' | 'touch' | 'pad';

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const JUMP = new Set(['Space', 'ArrowUp', 'KeyW', 'KeyZ', 'KeyX', 'KeyK', 'Enter']);

export interface Pad {
  x: number;
  jump: boolean;
  pressed: boolean;
}

/** Where a finger is, as fractions of the screen. */
interface Finger {
  x: number;
  y: number;
}

/** Keyboard, gamepad and thumbs, folded into one direction and one button. */
export class Input {
  device: InputDevice = 'keys';
  /** Keys that are not movement, by code. */
  onKey: (code: string) => void = () => {};
  /** Any press or tap at all; used to unlock sound. */
  onWake: () => void = () => {};
  onTap: (x: number, y: number) => boolean = () => false;
  /** Where, across the screen, "left" ends and "right" begins for thumbs. */
  split = 0.2;
  /** Is a touch anywhere the button? Otherwise only the right half of the screen is. */
  anywhere = false;

  /** Directions held, most recent last, so rolling from one key to the other turns at once. */
  private dirs: number[] = [];
  private jumps = new Set<string>();
  private fingers = new Map<number, Finger>();
  private pressed = false;
  private stickX = 0;
  private padJump = false;

  /** `until` stops it listening, for a game that is only on the page for a while. `picture` is the screen, if `el` is bigger. */
  constructor(el: HTMLElement, until?: AbortSignal, picture: HTMLElement = el) {
    const opt = { signal: until };
    window.addEventListener('keydown', (e) => {
      // Somebody is typing their name, which may well have a W in it.
      if (e.target instanceof HTMLInputElement) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const dir = LEFT.has(e.code) ? -1 : RIGHT.has(e.code) ? 1 : 0;
      if (dir || JUMP.has(e.code) || e.code === 'ArrowDown') e.preventDefault();
      if (e.repeat) return;
      this.device = 'keys';
      this.onWake();
      if (dir) this.dirs = [...this.dirs.filter((d) => d !== dir), dir];
      else if (JUMP.has(e.code)) {
        this.jumps.add(e.code);
        this.pressed = true;
      }
      this.onKey(e.code);
    }, opt);
    window.addEventListener('keyup', (e) => {
      const dir = LEFT.has(e.code) ? -1 : RIGHT.has(e.code) ? 1 : 0;
      if (dir) this.dirs = this.dirs.filter((d) => d !== dir);
      this.jumps.delete(e.code);
    }, opt);
    window.addEventListener('blur', () => this.letGo(), opt);

    const at = (e: PointerEvent): Finger => {
      const r = picture.getBoundingClientRect();
      return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
    };
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      window.focus();
      if (e.pointerType !== 'mouse') this.device = 'touch';
      this.onWake();
      const f = at(e);
      if (this.onTap(f.x, f.y)) return;
      if (e.pointerType === 'mouse') {
        this.pressed = true;
        return;
      }
      this.fingers.set(e.pointerId, f);
      if (this.anywhere || f.x >= 0.5) this.pressed = true;
    }, opt);
    el.addEventListener('pointermove', (e) => {
      if (this.fingers.has(e.pointerId)) this.fingers.set(e.pointerId, at(e));
    }, opt);
    const up = (e: PointerEvent): void => {
      this.fingers.delete(e.pointerId);
      // Some phones only allow sound once a touch has ended.
      this.onWake();
    };
    window.addEventListener('pointerup', up, opt);
    window.addEventListener('pointercancel', up, opt);
    el.addEventListener('contextmenu', (e) => e.preventDefault(), opt);
  }

  letGo(): void {
    this.dirs = [];
    this.jumps.clear();
    this.fingers.clear();
    this.pressed = false;
  }

  /** Which on-screen buttons are down, for drawing them. */
  get thumbs(): { left: boolean; right: boolean; jump: boolean } {
    let left = false;
    let right = false;
    let jump = false;
    for (const f of this.fingers.values()) {
      if (f.x >= 0.5) jump = true;
      else if (f.x < this.split) left = true;
      else right = true;
    }
    return { left, right, jump };
  }

  /** Read the gamepad once per frame. */
  poll(): void {
    this.stickX = 0;
    let jump = false;
    for (const g of navigator.getGamepads?.() ?? []) {
      if (!g) continue;
      const x = g.axes[0] ?? 0;
      if (Math.abs(x) > 0.35) this.stickX = Math.sign(x);
      if (g.buttons[14]?.pressed) this.stickX = -1;
      if (g.buttons[15]?.pressed) this.stickX = 1;
      jump ||= !!(g.buttons[0]?.pressed || g.buttons[1]?.pressed);
    }
    if (jump && !this.padJump) {
      this.pressed = true;
      this.device = 'pad';
      this.onWake();
    }
    this.padJump = jump;
  }

  /** The state for the next tick. A press is reported exactly once. */
  take(): Pad {
    const t = this.thumbs;
    const x = this.dirs[this.dirs.length - 1] ?? (t.left ? -1 : t.right ? 1 : this.stickX);
    const pad = { x, jump: this.jumps.size > 0 || t.jump || this.padJump, pressed: this.pressed };
    this.pressed = false;
    return pad;
  }
}
