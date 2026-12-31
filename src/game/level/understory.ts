import type { Builder } from './builder.ts';

/**
 * Section one: up a great tree. The trunk stands at x 128-192, so branches grow either from it or
 * from the trees at the edges. Mostly forgiving: miss, and a lower branch usually catches you.
 *
 * It gets harder in three steps, each with something new: saplings that bend, then brambles, then a
 * jay who drops acorns. Whatever has been introduced keeps turning up afterwards.
 */
export function understory(b: Builder): void {
  b.section('The Understory', 1710, 70);

  // Forest floor. One new idea at a time, with room to be clumsy.
  b.block('log', 206, 14, 42, 14);
  b.block('stump', 278, 34, 42, 34);
  b.ledge('branch', 192, 66, 60, 'l');
  b.ledge('branch', 262, 98, 58, 'r');
  b.ledge('branch', 192, 130, 42, 'l');
  b.ledge('shelf', 141, 160, 36);
  // First new thing: saplings. The tip sinks while you stand on it, so do not settle in.
  b.bendy('sapling', 76, 190, 52, 'r', 18);
  b.ledge('branch', 0, 222, 40, 'l');
  b.bendy('sapling', 80, 254, 48, 'r', 18);

  // Mushrooms throw you.
  b.ledge('branch', 0, 284, 52, 'l');
  b.bouncy('cap', 6, 295, 26, 92);
  b.ledge('branch', 74, 366, 54, 'r');
  b.ledge('shelf', 146, 396, 30);
  b.bendy('sapling', 192, 424, 48, 'l', 20);
  b.ledge('branch', 262, 452, 58, 'r');
  b.bouncy('cap', 290, 463, 26, 92);

  // The hollow: kick from wall to wall, or go round by the twigs.
  b.ledge('branch', 192, 532, 50, 'l');
  b.ledge('shelf', 128, 512, 64);
  b.block('bark', 128, 732, 14, 220, 'l');
  b.block('bark', 178, 732, 14, 172, 'r');
  b.crumbly('twig', 290, 564, 30, 'r');
  b.crumbly('twig', 192, 596, 34, 'l');
  b.crumbly('twig', 290, 628, 30, 'r');
  b.crumbly('twig', 192, 660, 36, 'l');
  b.crumbly('twig', 280, 692, 40, 'r');
  b.ledge('branch', 192, 724, 38, 'l');

  // Second new thing: brambles. Hop over the first, and do not overshoot the rest.
  b.ledge('branch', 66, 760, 62, 'r');
  b.bramble(102, 760, 8);
  b.crumbly('twig', 0, 792, 36, 'l');
  b.bramble(0, 792, 9, 1);
  b.crumbly('twig', 92, 825, 36, 'r');
  b.ledge('shelf', 148, 860, 26);
  b.crumbly('twig', 192, 892, 30, 'l');
  b.ledge('branch', 270, 920, 50, 'r');
  b.bouncy('cap', 294, 931, 24, 104);
  b.ledge('branch', 192, 1012, 38, 'l');
  b.ledge('shelf', 144, 1044, 24);
  b.ledge('branch', 90, 1076, 38, 'r');
  b.ledge('branch', 0, 1108, 38, 'l');
  b.bramble(0, 1108, 13, 1);

  // Canopy. Longer leaps, a long way down, and the third new thing: somebody dropping acorns.
  b.ledge('nestbox', 58, 1140, 22);
  b.crumbly('twig', 98, 1172, 30, 'r');
  b.ledge('shelf', 150, 1204, 22);
  // Something to land on while you learn about the acorns.
  b.ledge('branch', 258, 1080, 62, 'r');
  b.ledge('branch', 192, 1238, 32, 'l');
  b.ledge('nestbox', 249, 1270, 24);
  b.acorns(261, 1424, 1270, 3.2);
  b.ledge('branch', 281, 1304, 39, 'r');
  b.bramble(309, 1304, 11, -1);
  b.crumbly('twig', 192, 1334, 38, 'l');
  b.acorns(217, 1476, 1334, 2.6, 0.4);
  b.ledge('shelf', 146, 1366, 22);
  b.bendy('sapling', 88, 1398, 40, 'r', 18);
  b.ledge('branch', 0, 1430, 34, 'l');

  // Hanging nests, then one last mushroom up through the leaves.
  b.mover('nest', 68, 1462, 24, { kind: 'sway', ax: 18, ay: 2, period: 3.8, phase: 0 });
  b.ledge('shelf', 144, 1492, 24);
  b.mover('nest', 218, 1524, 24, { kind: 'sway', ax: 20, ay: 2, period: 4.2, phase: 0.25 });
  b.ledge('branch', 280, 1556, 40, 'r');
  b.crumbly('twig', 192, 1586, 40, 'l');
  b.acorns(216, 1700, 1586, 2.4, 0.7);
  b.ledge('shelf', 144, 1616, 24);
  b.ledge('branch', 66, 1644, 62, 'r');
  b.bouncy('cap', 70, 1656, 30, 112);
}
