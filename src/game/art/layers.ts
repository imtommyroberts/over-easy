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
  backdrop: [
    'The woods/Distant tree/Slim', 'The woods/Distant tree/Stout',
    'The town/Star/Faint', 'The town/Star/Bright', 'The town/Star/Twinkling', 'The town/Moon/Full', 'The town/Distant hill/With a mill',
    'The sky/Sun/Rising', 'The sky/High cloud/Short', 'The sky/High cloud/Long', 'The sky/Distant peak/Snowy',
  ],
  midground: [
    'The woods/Distant tree/Leafy', 'The woods/Undergrowth/Repeats sideways', 'The woods/Undergrowth/Deep', 'The woods/Toadstools/In the distance',
    'The town/Distant roof/Narrow', 'The town/Distant roof/Medium', 'The town/Distant roof/Wide',
    'The town/Distant house/Narrow', 'The town/Distant house/Medium', 'The town/Distant house/Wide',
    'The town/Water tower/In the distance', 'The town/Dovecote/In the distance', 'The town/Bunting/In the distance',
    'The sky/Distant cloud/Small', 'The sky/Distant cloud/Medium', 'The sky/Distant cloud/Large', 'The sky/Distant bird/Gliding',
    'The sky/Hot air balloon/In the distance',
  ],
  foreground: [
    'The woods/Fern/Large', 'The woods/Fern/Small', 'The woods/Leafy bough/Overhanging', 'The woods/Ivy/Hanging',
    'The town/Window box/Overflowing', 'The town/Ivy/Climbing', 'The town/Potted tree/By the rail',
    'The sky/Near cloud/Soft', 'The sky/Birch spray/Overhanging',
  ],
};
/** Which end of a foreground sprite moves in the breeze. Those not listed keep still. */
export const BREEZE: Partial<Record<SpriteId, 'top' | 'bottom' | 'tip'>> = {
  'The woods/Fern/Large': 'top', 'The woods/Fern/Small': 'top', 'The town/Potted tree/By the rail': 'top',
  'The woods/Ivy/Hanging': 'bottom', 'The town/Ivy/Climbing': 'bottom',
  'The woods/Leafy bough/Overhanging': 'tip', 'The sky/Birch spray/Overhanging': 'tip',
};

const homes = new Map<string, LayerKey>(Object.entries(HOME).flatMap(([key, ids]) => ids.map((id) => [id, key as LayerKey] as const)));

/** The layer a sprite was made for, or null for lettering and buttons, which are on top of the picture and not in it. */
export const layerOf = (id: string): LayerKey | null => homes.get(id) ?? (/^(Interface|Lettering)\//.test(id) ? null : 'gameplay');
