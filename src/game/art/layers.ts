/**
 * How deep the picture is. Everything belongs to one of four layers, drawn from the back to the front, and the
 * further from the player a layer is, the more its scrolling differs from the climb's.
 */
import type { SpriteId } from './art.ts';

export type LayerKey = 'backdrop' | 'midground' | 'gameplay' | 'foreground';

export const LAYERS: readonly { key: LayerKey; name: string; about: string }[] = [
  { key: 'backdrop', name: 'Backdrop', about: 'The sky and whatever is furthest away. It hardly moves.' },
  { key: 'midground', name: 'Mid ground', about: 'Behind the climb, and moving at half its speed.' },
  { key: 'gameplay', name: 'Gameplay', about: 'The climb itself: the player, everything it can touch, and whatever is fixed to that.' },
  { key: 'foreground', name: 'Foreground', about: 'Nearer than the player, and moving faster than the climb. It thins out where the player is behind it.' },
];

/** How fast each layer scrolls compared with the climb. */
export const RATES: Record<LayerKey, number> = { backdrop: 0.22, midground: 0.5, gameplay: 1, foreground: 1.3 };

/**
 * The sprites made for the other three layers. Anything not listed here is for gameplay. A sprite can still be
 * put in any layer by hand: this is where the editors file it, and where a new one goes to begin with.
 */
const HOME: Record<Exclude<LayerKey, 'gameplay'>, readonly SpriteId[]> = {
  backdrop: ['The town/Star/Faint', 'The town/Star/Twinkling', 'The town/Moon/Full', 'The sky/Sun/Rising'],
  midground: ['The woods/Distant tree/Broken lines', 'The town/Distant house/Broken lines', 'The sky/Distant cloud/Broken line'],
  foreground: [],
};

const homes = new Map<string, LayerKey>(Object.entries(HOME).flatMap(([key, ids]) => ids.map((id) => [id, key as LayerKey] as const)));

/** The layer a sprite was made for, or null for lettering and buttons, which are on top of the picture and not in it. */
export const layerOf = (id: string): LayerKey | null => homes.get(id) ?? (/^(Interface|Lettering)\//.test(id) ? null : 'gameplay');
