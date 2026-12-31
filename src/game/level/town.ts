import type { Builder } from './builder.ts';

/**
 * Section two: Upper Perching. Nobody here needs stairs, so there are none. Washing lines, awnings,
 * a tight alley, a bucket lift, bad roofs, and a bell tower with a bell in it.
 */
export function town(b: Builder): void {
  b.section('Upper Perching', 2000, 60);

  // Market.
  b.block('crate', 134, 20, 24, 20);
  b.bouncy('awning', 172, 52, 56, 100);
  b.block('crate', 0, 24, 28, 24);
  b.ledge('sill', 0, 58, 32, 'l');
  b.ledge('lamp', 66, 90, 18);
  b.ledge('balcony', 0, 122, 42, 'l');
  b.ledge('balcony', 266, 126, 54, 'r');

  // Washing day. The lines give a little underfoot.
  b.rope('washing', 84, 158, 164, 9);
  b.ledge('sill', 288, 192, 32, 'r');
  b.ledge('balcony', 0, 192, 48, 'l');
  b.rope('washing', 66, 226, 172, 9);
  b.ledge('lamp', 252, 258, 18);
  b.ledge('balcony', 282, 290, 38, 'r');
  b.rope('washing', 112, 320, 136, 8);
  b.ledge('lamp', 80, 350, 18);
  b.ledge('balcony', 0, 382, 46, 'l');
  b.bouncy('awning', 60, 400, 44, 100);

  // The alley between two birdhouses. Pegs round the side are slower but surer.
  b.ledge('bridge', 112, 474, 142);
  b.block('house', 66, 716, 62, 214, 'l');
  b.block('house', 172, 746, 64, 244, 'r');
  b.ledge('peg', 128, 606, 12, 'l');
  b.ledge('sill', 292, 506, 28, 'r');
  b.ledge('peg', 236, 538, 16, 'l');
  b.ledge('sill', 296, 570, 24, 'r');
  b.ledge('peg', 236, 602, 16, 'l');
  b.ledge('sill', 296, 634, 24, 'r');
  b.ledge('peg', 236, 666, 16, 'l');
  b.ledge('sill', 296, 698, 24, 'r');

  // Shop signs, or wait for the bucket.
  b.mover('bucket', 138, 730, 24, { kind: 'lift', rise: 172, period: 8, phase: 0 });
  b.ledge('sign', 258, 776, 28);
  b.ledge('sill', 296, 808, 24, 'r');
  b.ledge('sign', 226, 838, 28);
  b.crumbly('tile', 180, 870, 28);
  b.ledge('bridge', 92, 900, 38);
  b.ledge('balcony', 0, 930, 46, 'l');

  // Rooftops. Loose tiles, narrow ridges, a wire.
  b.ledge('roof', 74, 962, 34);
  b.rope('wire', 122, 992, 98, 7);
  b.ledge('roof', 240, 1022, 32);
  b.crumbly('tile', 292, 1054, 28, 'r');
  b.ledge('roof', 234, 1086, 30);
  b.crumbly('tile', 180, 1118, 28);
  b.ledge('roof', 118, 1148, 32);
  b.crumbly('tile', 62, 1180, 28);
  b.ledge('sill', 0, 1212, 28, 'l');
  b.bouncy('awning', 46, 1228, 34, 104);
  b.ledge('roof', 104, 1306, 30);
  b.rope('wire', 152, 1336, 104, 7);
  b.ledge('sill', 290, 1366, 30, 'r');
  b.ledge('lamp', 252, 1398, 18);

  // The bell tower, climbed from the inside.
  b.ledge('bridge', 158, 1430, 74);
  b.block('tower', 86, 1880, 14, 408, 'l');
  b.block('tower', 220, 1880, 14, 370, 'r');
  b.ledge('beam', 100, 1462, 40, 'l');
  b.ledge('beam', 178, 1494, 42, 'r');
  b.mover('pendulum', 146, 1528, 28, { kind: 'sway', ax: 26, ay: 2, period: 3.4, phase: 0 });
  b.ledge('beam', 100, 1560, 24, 'l');
  b.crumbly('plank', 142, 1592, 30);
  b.ledge('beam', 194, 1624, 26, 'r');
  b.mover('gear', 134, 1656, 30, { kind: 'sway', ax: 18, ay: 4, period: 3, phase: 0.2 });
  b.ledge('beam', 100, 1688, 22, 'l');
  b.crumbly('plank', 146, 1720, 28);
  b.ledge('beam', 196, 1750, 24, 'r');
  b.mover('pendulum', 146, 1784, 28, { kind: 'sway', ax: 24, ay: 2, period: 3, phase: 0.5 });
  b.ledge('beam', 100, 1816, 24, 'l');
  b.ledge('beam', 190, 1846, 30, 'r');
  b.bouncy('bell', 134, 1868, 38, 170);
}
