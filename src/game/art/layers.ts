/**
 * How deep the picture is. Everything belongs to one of four layers, drawn from the back to the front, and the
 * further from the player a layer is, the more its scrolling differs from the climb's.
 */
import type { SpriteId } from './art.ts';
import { style } from './style.ts';

export type LayerKey = 'backdrop' | 'midground' | 'gameplay' | 'foreground';

export const LAYERS: readonly { key: LayerKey; name: string; about: string }[] = [
  { key: 'backdrop', name: 'Backdrop', about: 'The sky and whatever is furthest away. It hardly moves.' },
  { key: 'midground', name: 'Mid ground', about: 'Behind the climb, and moving at half its speed.' },
  { key: 'gameplay', name: 'Gameplay', about: 'The climb itself: the player, everything it can touch, and whatever is fixed to that.' },
  { key: 'foreground', name: 'Foreground', about: 'Nearer than the player, and moving faster than the climb. It thins out where the player is behind it.' },
];

/** The layers of the style that is on. With nothing behind the climb that scrolls by itself, the first two only say what is drawn first, and there is no foreground. */
export const layersNow = (): typeof LAYERS => (style.planes ? LAYERS : LAYERS.filter((l) => l.key !== 'foreground').map((l) => ({
  ...l, about: l.key === 'backdrop' ? 'The sky and whatever is furthest away.' : l.key === 'midground' ? 'Behind the climb, and in front of the backdrop.' : l.about,
})));

/** How fast each layer scrolls compared with the climb. */
export const RATES: Record<LayerKey, number> = { backdrop: 0.22, midground: 0.5, gameplay: 1, foreground: 1.3 };

/**
 * The sprites made for the other three layers. Anything not listed here is for gameplay. A sprite can still be
 * put in any layer by hand: this is where the editors file it, and where a new one goes to begin with.
 */
const HOME: Record<Exclude<LayerKey, 'gameplay'>, readonly SpriteId[]> = {
  backdrop: ['The woods/Distant tree/Far', 'The town/Star/Twinkling', 'The town/Moon/Full', 'The town/Far house/Roof', 'The town/Far house/Wall', 'The sky/Sun/Rising', 'The sky/High cloud/Streak', 'The sky/Far nest/Lit'],
  midground: ['The woods/Distant tree/Near', 'The woods/Bushes/Repeats sideways', 'The town/Distant house/Roof', 'The town/Distant house/Wall', 'The town/Distant house/Beams', 'The sky/Distant cloud/Drifting'],
  foreground: ['The woods/Fern/Large', 'The tree/Leafy bough/Overhanging', 'The sky/Near cloud/Soft'],
};
/** Which end of a foreground sprite moves in the breeze. Those not listed keep still. */
export const BREEZE: Partial<Record<SpriteId, 'top' | 'bottom' | 'tip'>> = { 'The woods/Fern/Large': 'top', 'The tree/Leafy bough/Overhanging': 'tip' };

const homes = new Map<string, LayerKey>(Object.entries(HOME).flatMap(([key, ids]) => ids.map((id) => [id, key as LayerKey] as const)));

/** The layer a sprite was made for, or null for lettering and buttons, which are on top of the picture and not in it. */
export const layerOf = (id: string): LayerKey | null => homes.get(id) ?? (/^(Interface|Lettering)\//.test(id) ? null : 'gameplay');
