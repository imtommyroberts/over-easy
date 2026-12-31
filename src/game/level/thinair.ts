import type { Builder } from './builder.ts';

/**
 * Section three: nothing underneath but sky. Clouds that hold, clouds that do not, geese with
 * somewhere to be, and gusts. Miss here and you generally go all the way down.
 *
 * Three steps up in difficulty: warm air to ride, then storm clouds, then falling feathers.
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
  b.ledge('cloud', 277, 64, 38);
  b.crumbly('wisp', 187, 96, 34);
  b.ledge('cloud', 99, 126, 34);
  // First new thing: warm air. Jump in and it carries you up; steer out at the top.
  b.updraft(46, 42, 112, 200);
  b.ledge('cloud', 6, 190, 30);
  b.crumbly('wisp', 62, 222, 30);
  b.ledge('cloud', 123, 252, 30);

  // Geese, heading east, then west.
  geese(286, 46, 96, 0);
  b.ledge('cloud', 271, 318, 34);
  geese(352, -48, 96, 40);
  b.ledge('cloud', 13, 384, 32);
  b.crumbly('wisp', 74, 416, 28);
  b.ledge('cloud', 132, 446, 28);
  b.ledge('cloud', 192, 478, 24);

  // A balloon. The top is springy.
  b.mover('basket', 248, 508, 30, { kind: 'sway', ax: 0, ay: 8, period: 6, phase: 0 });
  b.ledge('cloud', 188, 540, 22);
  b.updraft(140, 38, 482, 612);
  b.ledge('cloud', 184, 602, 20);
  b.bouncy('balloon', 236, 618, 54, 124, { path: { kind: 'sway', ax: 0, ay: 8, period: 6, phase: 0 } });
  b.ledge('cloud', 162, 708, 30);

  // Gusts. Wait for the lull, or lean into it. Second new thing: storm clouds. Leave before they go off.
  // Only ever put one where the step before it is somewhere you can wait.
  b.gust(716, 1010, 42, 5.2);
  b.ledge('cloud', 102, 740, 28);
  b.mover('kite', 52, 772, 26, { kind: 'sway', ax: 10, ay: 3, period: 4.4, phase: 0 });
  b.storm(0, 804, 34, 3.6);
  b.crumbly('wisp', 58, 836, 28);
  b.ledge('cloud', 112, 868, 28);
  b.mover('kite', 176, 900, 26, { kind: 'sway', ax: 12, ay: 3, period: 4.8, phase: 0.5 });
  b.storm(242, 932, 34, 3.4, 0.5);
  b.ledge('cloud', 190, 964, 26);
  b.storm(126, 994, 36, 3.4, 0.2);

  // Rush hour.
  geese(1026, -44, 96, 0);
  geese(1059, 48, 120, 70);
  geese(1092, -52, 120, 30);
  b.ledge('cloud', 7, 1124, 32);
  b.ledge('cloud', 60, 1155, 26);
  b.storm(92, 1186, 46, 3.2, 0.7);

  // One goose is going up. Get on.
  geese(1131, 44, 160, 0, 324);
  b.ledge('cloud', 276, 1392, 38);
  b.ledge('cloud', 218, 1424, 36);
  // Third new thing: feathers. They only go down, so hop off before they take you with them.
  b.feathers(152, 1504, 1430, 2, 5.6);
  b.ledge('cloud', 100, 1479, 28);
  b.updraft(36, 40, 1470, 1564);
  b.ledge('cloud', 86, 1552, 22);

  // The last tree in the world, and the wind that lives there.
  b.gust(1560, 1960, -40, 4.8, 0.3);
  b.ledge('bough', 126, 1586, 32, 'r');
  b.ledge('bough', 162, 1620, 40, 'l');
  b.mover('kite', 238, 1652, 24, { kind: 'sway', ax: 14, ay: 3, period: 4.2, phase: 0 });
  b.ledge('bough', 162, 1684, 34, 'l');
  b.ledge('bough', 128, 1719, 30, 'r');
  b.feathers(80, 1800, 1726, 2, 5.6);
  b.ledge('bough', 132, 1778, 26, 'r');
  geese(1814, 52, 120, 20);
  b.ledge('bough', 162, 1851, 30, 'l');
  b.feathers(208, 1932, 1858, 2, 5.6);
  b.ledge('bough', 162, 1908, 28, 'l');
  b.ledge('bough', 134, 1945, 24, 'r');
  b.feathers(86, 2026, 1952, 2, 5.6);
  b.ledge('bough', 136, 2004, 22, 'r');
  b.ledge('bough', 162, 2038, 26, 'l');
  b.ledge('bough', 136, 2068, 22, 'r');

  b.finish('nest', 128, 64);
}
