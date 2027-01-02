/** Puts sprites on the page: colours, backgrounds and pixels. */
import { DIM, FAR, GLOW, MID, SKY, WHITE } from '../engine/palette.ts';
import type { Palette } from '../engine/palette.ts';
import { CLEAR } from '../engine/surface.ts';
import type { Surface } from '../engine/surface.ts';
import { style } from '../game/art/style.ts';
import { coloursOf } from '../game/palettes.ts';

export interface Scene {
  name: string;
  colours: Palette;
}

/** The woods' own colours, apart from the distance, which would hardly show on a white page. */
const onPage = (): Palette => {
  const p = coloursOf(0).slice();
  if (style.colours) {
    p[SKY] = 0xffffffff;
    return p;
  }
  const grey = (v: number): number => (0xff000000 | (v << 16) | (v << 8) | v) >>> 0;
  p[SKY] = grey(255);
  p[FAR] = grey(222);
  p[MID] = grey(196);
  p[DIM] = grey(160);
  p[GLOW] = grey(234);
  return p;
};
/** Only the woods are drawn in every style. */
export const SCENES: readonly Scene[] = [
  { name: 'Page', colours: onPage() },
  { name: 'Woods', colours: coloursOf(0) },
  ...(style.bits === 16 ? [] : [{ name: 'Town', colours: coloursOf(1) }, { name: 'Sky', colours: coloursOf(2) }]),
];

export const css = (p: Palette, slot: number): string => {
  const v = p[slot]!;
  return `rgb(${v & 255} ${(v >> 8) & 255} ${(v >> 16) & 255})`;
};

/** Paint a sprite one canvas pixel to the dot; CSS makes it bigger. */
export function paint(canvas: HTMLCanvasElement, s: Surface, scene: Scene = SCENES[0]!, edged = pale(s)): void {
  canvas.width = s.w;
  canvas.height = s.h;
  const g = canvas.getContext('2d')!;
  const image = g.createImageData(s.w, s.h);
  const px = new Uint32Array(image.data.buffer);
  for (let k = 0; k < px.length; k++) {
    const c = s.data[k]!;
    px[k] = c === CLEAR ? 0 : scene.colours[c]!;
  }
  g.putImageData(image, 0, 0);
  canvas.classList.toggle('pale', scene === SCENES[0] && edged);
}

/** Whether much of the edge is white, with no outline to show where it stops. */
export function pale(s: Surface): boolean {
  let n = 0;
  for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
    if (s.get(x, y) === WHITE && [s.get(x - 1, y), s.get(x + 1, y), s.get(x, y - 1), s.get(x, y + 1)].includes(CLEAR)) n++;
  }
  return n > 5;
}

/** How much bigger to show something so that it fills its box on the page: whole pixels when there is room. */
export function magnify(w: number, h: number): number {
  const z = Math.min(6, 132 / w, 132 / h);
  return z >= 1 ? Math.floor(z) : z;
}

type Child = Node | string | null | false;

/** Make an element. Anything passed as text stays text. */
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> & { class?: string } = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const { class: name, ...rest } = props;
  const e = Object.assign(document.createElement(tag), rest) as HTMLElementTagNameMap[K];
  if (name) e.className = name;
  e.append(...children.filter((c): c is Node | string => !!c));
  return e;
}
