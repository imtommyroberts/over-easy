import type { Builder } from './builder.ts';

/**
 * Section two: Upper Perching. Nobody here needs stairs, so there are none. Washing lines, awnings,
 * a tight alley, a bucket lift, bad roofs, and a bell tower with a bell in it.
 *
 * Three steps up in difficulty: washing lines that run on pulleys, then shutters that open and close,
 * then cuckoos behind little doors.
 */
export function town(b: Builder): void {
  b.section('Upper Perching', 2000, 60);

  // Market.
  b.block('crate', 134, 20, 24, 20);
  b.bouncy('awning', 172, 52, 56, 100);
  b.block('crate', 0, 24, 28, 24);
  b.ledge('sill', 0, 58, 28, 'l');
  b.ledge('lamp', 66, 90, 18);
  b.ledge('balcony', 0, 122, 36, 'l');
  b.ledge('balcony', 274, 126, 46, 'r');

  // Washing day. The lines give a little underfoot, and after the first one they run: the first new thing.
  b.rope('washing', 84, 158, 164, 9);
  b.ledge('sill', 292, 192, 28, 'r');
  b.ledge('balcony', 0, 192, 42, 'l');
  b.rope('washing', 66, 226, 172, 9, -36);
  b.ledge('lamp', 252, 258, 18);
  b.ledge('balcony', 288, 290, 32, 'r');
  b.rope('washing', 112, 320, 136, 8, 40);
  b.ledge('lamp', 80, 350, 18);
  b.ledge('balcony', 0, 382, 40, 'l');
  b.bouncy('awning', 60, 400, 44, 100);

  // The alley between two birdhouses. Pegs round the side are slower but surer.
  b.ledge('bridge', 112, 474, 142);
  b.block('house', 66, 716, 62, 214, 'l');
  b.block('house', 172, 746, 64, 244, 'r');
  b.ledge('peg', 128, 606, 12, 'l');
  b.ledge('sill', 296, 506, 24, 'r');
  b.ledge('peg', 236, 538, 16, 'l');
  b.ledge('sill', 300, 570, 20, 'r');
  b.ledge('peg', 236, 602, 16, 'l');
  b.ledge('sill', 300, 634, 20, 'r');
  b.ledge('peg', 236, 666, 16, 'l');
  b.ledge('sill', 300, 698, 20, 'r');

  // Shop signs, or wait for the bucket. Second new thing: shutters, which close again.
  b.mover('bucket', 140, 730, 20, { kind: 'lift', rise: 172, period: 8, phase: 0 });
  b.ledge('sign', 260, 776, 24);
  b.timed('shutter', 294, 808, 26, 'r', 2.4, 3.8);
  b.ledge('sign', 228, 838, 24);
  b.crumbly('tile', 182, 870, 24);
  b.ledge('bridge', 92, 900, 38);
  b.ledge('balcony', 0, 930, 40, 'l');

  // Rooftops. Loose tiles, narrow ridges, a wire.
  b.ledge('roof', 76, 962, 30);
  b.rope('wire', 122, 992, 98, 7);
  b.ledge('roof', 242, 1022, 28);
  b.timed('shutter', 294, 1054, 26, 'r', 2.1, 3.6, 0.3);
  b.ledge('roof', 236, 1086, 26);
  b.crumbly('tile', 182, 1118, 24);
  b.ledge('roof', 120, 1148, 28);
  b.ledge('roof', 64, 1180, 24);
  b.timed('shutter', 0, 1212, 28, 'l', 2, 3.4, 0.6);
  b.bouncy('awning', 46, 1228, 34, 104);
  b.ledge('roof', 106, 1306, 26);
  b.rope('wire', 152, 1336, 104, 7, -30);
  b.timed('shutter', 292, 1366, 28, 'r', 2.2, 3.6, 0.1);
  b.ledge('lamp', 252, 1398, 18);

  // The bell tower, climbed from the inside. Third new thing: cuckoos. Stand clear of the little doors.
  b.ledge('bridge', 158, 1430, 74);
  b.block('tower', 86, 1880, 14, 408, 'l');
  b.block('tower', 220, 1880, 14, 370, 'r');
  b.ledge('beam', 100, 1462, 34, 'l');
  b.ledge('beam', 182, 1494, 38, 'r');
  b.cuckoo('r', 220, 1494, 2.8);
  b.mover('pendulum', 148, 1528, 24, { kind: 'sway', ax: 26, ay: 2, period: 3.4, phase: 0 });
  b.ledge('beam', 100, 1560, 20, 'l');
  b.crumbly('plank', 144, 1592, 26);
  b.ledge('beam', 192, 1624, 28, 'r');
  b.cuckoo('r', 220, 1624, 2.5, 0.4);
  b.mover('gear', 136, 1656, 26, { kind: 'sway', ax: 18, ay: 4, period: 3, phase: 0.2 });
  b.ledge('beam', 100, 1688, 26, 'l');
  b.cuckoo('l', 100, 1688, 2.5, 0.8);
  b.crumbly('plank', 148, 1720, 24);
  b.ledge('beam', 200, 1750, 20, 'r');
  b.mover('pendulum', 148, 1784, 24, { kind: 'sway', ax: 24, ay: 2, period: 3, phase: 0.5 });
  b.ledge('beam', 100, 1816, 30, 'l');
  b.cuckoo('l', 100, 1816, 2.4, 0.2);
  b.ledge('beam', 188, 1846, 32, 'r');
  b.bouncy('bell', 134, 1868, 38, 170);
}
