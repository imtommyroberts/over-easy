import type { Builder } from './builder.ts';

/**
 * Section three: nothing underneath but sky. Clouds that hold, clouds that do not, geese with
 * somewhere to be, and gusts. Miss here and you generally go all the way down.
 */
export function thinAir(b: Builder): void {
  b.section('Thin Air', 2100, 70, false);

  /** A steady line of geese. Gaps are regular, so there is always another one coming. */
  const geese = (h: number, speed: number, gap: number, offset: number, climb = 0): void => {
    for (let x = 0; x < 480; x += gap)
      b.mover('goose', -80 + ((x + offset) % 480), h, 28, { kind: 'loop', x0: -80, x1: 400, speed, bob: 2, climb });
  };

  // Finding your feet.
  b.ledge('cloud', 226, 32, 50);
  b.ledge('cloud', 274, 64, 44);
  b.crumbly('wisp', 184, 96, 40);
  b.ledge('cloud', 96, 126, 40);
  b.crumbly('wisp', 40, 158, 34);
  b.ledge('cloud', 4, 190, 34);
  b.crumbly('wisp', 60, 222, 34);
  b.ledge('cloud', 120, 252, 36);

  // Geese, heading east, then west.
  geese(286, 46, 96, 0);
  b.ledge('cloud', 268, 318, 40);
  geese(352, -48, 96, 40);
  b.ledge('cloud', 10, 384, 38);
  b.crumbly('wisp', 72, 416, 32);
  b.ledge('cloud', 130, 446, 32);
  b.ledge('cloud', 190, 478, 28);

  // A balloon. The top is springy.
  b.mover('basket', 248, 508, 30, { kind: 'sway', ax: 0, ay: 8, period: 6, phase: 0 });
  b.ledge('cloud', 186, 540, 26);
  b.crumbly('wisp', 132, 572, 30);
  b.ledge('cloud', 182, 602, 24);
  b.bouncy('balloon', 236, 618, 54, 124, { path: { kind: 'sway', ax: 0, ay: 8, period: 6, phase: 0 } });
  b.ledge('cloud', 160, 708, 34);

  // Gusts. Wait for the lull, or lean into it.
  b.gust(716, 1010, 42, 5.2);
  b.ledge('cloud', 100, 740, 32);
  b.mover('kite', 50, 772, 30, { kind: 'sway', ax: 10, ay: 3, period: 4.4, phase: 0 });
  b.ledge('cloud', 0, 804, 34);
  b.crumbly('wisp', 56, 836, 32);
  b.ledge('cloud', 110, 868, 32);
  b.mover('kite', 174, 900, 30, { kind: 'sway', ax: 12, ay: 3, period: 4.8, phase: 0.5 });
  b.ledge('cloud', 242, 932, 34);
  b.crumbly('wisp', 188, 964, 32);
  b.ledge('cloud', 126, 994, 36);

  // Rush hour.
  geese(1026, -44, 96, 0);
  geese(1059, 48, 120, 70);
  geese(1092, -52, 120, 30);
  b.ledge('cloud', 4, 1124, 38);
  b.crumbly('wisp', 60, 1155, 30);
  b.ledge('cloud', 92, 1186, 46);

  // One goose is going up. Get on.
  geese(1131, 44, 160, 0, 324);
  b.ledge('cloud', 280, 1392, 38);
  b.ledge('cloud', 220, 1424, 34);
  b.crumbly('wisp', 150, 1456, 30);
  b.ledge('cloud', 88, 1486, 28);
  b.crumbly('wisp', 34, 1518, 28);
  b.ledge('cloud', 84, 1552, 26);

  // The last tree in the world, and the wind that lives there.
  b.gust(1560, 1960, -40, 4.8, 0.3);
  b.ledge('bough', 120, 1586, 38, 'r');
  b.ledge('bough', 162, 1620, 46, 'l');
  b.mover('kite', 236, 1652, 28, { kind: 'sway', ax: 14, ay: 3, period: 4.2, phase: 0 });
  b.ledge('bough', 162, 1684, 40, 'l');
  b.ledge('bough', 124, 1716, 34, 'r');
  b.crumbly('wisp', 58, 1748, 30);
  b.ledge('bough', 128, 1780, 30, 'r');
  geese(1814, 52, 120, 20);
  b.ledge('bough', 162, 1846, 36, 'l');
  b.crumbly('wisp', 226, 1878, 28);
  b.ledge('bough', 162, 1910, 32, 'l');
  b.ledge('bough', 130, 1942, 28, 'r');
  b.crumbly('wisp', 66, 1974, 28);
  b.ledge('bough', 132, 2006, 26, 'r');
  b.ledge('bough', 162, 2038, 30, 'l');
  b.ledge('bough', 132, 2068, 26, 'r');

  b.finish('nest', 128, 64);
}
