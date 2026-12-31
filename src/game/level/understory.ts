import type { Builder } from './builder.ts';

/**
 * Section one: up a great tree. The trunk stands at x 128-192, so branches grow either from it or
 * from the trees at the edges. Mostly forgiving: miss, and a lower branch usually catches you.
 */
export function understory(b: Builder): void {
  b.section('The Understory', 1710, 70);

  // Forest floor. One new idea at a time, with room to be clumsy.
  b.block('log', 206, 14, 42, 14);
  b.block('stump', 278, 34, 42, 34);
  b.ledge('branch', 192, 66, 60, 'l');
  b.ledge('branch', 262, 98, 58, 'r');
  b.ledge('branch', 192, 130, 48, 'l');
  b.ledge('shelf', 138, 160, 42);
  b.ledge('branch', 68, 190, 60, 'r');
  b.ledge('branch', 0, 222, 46, 'l');
  b.ledge('branch', 72, 254, 56, 'r');

  // Mushrooms throw you.
  b.ledge('branch', 0, 284, 52, 'l');
  b.bouncy('cap', 6, 295, 26, 92);
  b.ledge('branch', 66, 366, 62, 'r');
  b.ledge('shelf', 144, 396, 34);
  b.ledge('branch', 192, 424, 56, 'l');
  b.ledge('branch', 262, 452, 58, 'r');
  b.bouncy('cap', 290, 463, 26, 92);

  // The hollow: kick from wall to wall, or go round by the twigs.
  b.ledge('branch', 192, 532, 58, 'l');
  b.ledge('shelf', 128, 512, 64);
  b.block('bark', 128, 732, 14, 220, 'l');
  b.block('bark', 178, 732, 14, 172, 'r');
  b.crumbly('twig', 286, 564, 34, 'r');
  b.crumbly('twig', 192, 596, 40, 'l');
  b.crumbly('twig', 284, 628, 36, 'r');
  b.crumbly('twig', 192, 660, 42, 'l');
  b.crumbly('twig', 274, 692, 46, 'r');
  b.ledge('branch', 192, 724, 44, 'l');

  // Thinner growth. Keep moving.
  b.ledge('branch', 66, 760, 62, 'r');
  b.crumbly('twig', 0, 792, 42, 'l');
  b.crumbly('twig', 86, 825, 42, 'r');
  b.ledge('shelf', 146, 860, 30);
  b.crumbly('twig', 192, 892, 36, 'l');
  b.ledge('branch', 270, 920, 50, 'r');
  b.bouncy('cap', 294, 931, 24, 104);
  b.ledge('branch', 192, 1012, 44, 'l');
  b.ledge('shelf', 142, 1044, 28);
  b.ledge('branch', 84, 1076, 44, 'r');
  b.ledge('branch', 0, 1108, 42, 'l');

  // Canopy. Longer leaps, and a long way down.
  b.ledge('nestbox', 56, 1140, 26);
  b.crumbly('twig', 94, 1172, 34, 'r');
  b.ledge('shelf', 148, 1204, 26);
  b.ledge('branch', 192, 1238, 32, 'l');
  b.ledge('nestbox', 252, 1270, 24);
  b.ledge('branch', 286, 1304, 34, 'r');
  b.crumbly('twig', 192, 1334, 44, 'l');
  b.ledge('shelf', 144, 1366, 26);
  b.ledge('branch', 82, 1398, 46, 'r');
  b.ledge('branch', 0, 1430, 40, 'l');

  // Hanging nests, then one last mushroom up through the leaves.
  b.mover('nest', 66, 1462, 28, { kind: 'sway', ax: 18, ay: 2, period: 3.8, phase: 0 });
  b.ledge('shelf', 142, 1492, 28);
  b.mover('nest', 216, 1524, 28, { kind: 'sway', ax: 20, ay: 2, period: 4.2, phase: 0.25 });
  b.ledge('branch', 284, 1556, 36, 'r');
  b.crumbly('twig', 192, 1586, 46, 'l');
  b.ledge('shelf', 142, 1616, 28);
  b.ledge('branch', 66, 1644, 62, 'r');
  b.bouncy('cap', 70, 1656, 30, 112);
}
