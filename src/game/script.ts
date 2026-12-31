/** Every word the birds say. */

export type Device = 'keys' | 'touch' | 'pad';

export const introLines = (device: Device): string[] => [
  'Hoo. That was a long way down.',
  'Your nest is right at the top. Past the woods, past the town, past the weather.',
  'So that is three climbs. You get three minutes for each.',
  'Too slow, and the stork carries you back down. He is very punctual.',
  device === 'touch' ? 'Left thumb runs. Right thumb jumps. Hold it to go higher.'
    : device === 'pad' ? 'Stick to run. A to jump. Hold it to go higher.'
    : 'Arrow keys to run. Space to jump. Hold it to go higher.',
  'Jump off walls, too. Birds hate that.',
  'The clock starts when you leave the ground. Off you pop.',
];

/** At the bottom of the screen while the owl talks. `click` is for when the page cannot hear the keys. */
export const turnPage = {
  keys: 'Press space to continue',
  touch: 'Tap to continue',
  pad: 'Press A to continue',
  click: 'Click to continue',
};

/** For eggs who have done this before. */
export const introAgain = ['Hoo. You again. Three climbs, three minutes each. You know the rest.'];

export const mayorLines = [
  'Well done!',
  'Welcome to Upper Perching. We heard you hit most of the branches.',
  'You will not find any stairs. Nobody here has ever needed them.',
  'Three minutes. Same stork.',
];

export const roosterLines = [
  'Well done!',
  'That was our bell, you know. The whole town is up.',
  'Might as well make it official.',
];

export const afterCrow = 'Only sky from here. It does not hold still, and neither do the geese.';

export const storkLines = (rides: number): string[] => [
  'Well done.',
  rides === 0 ? 'Not once did I have to carry you. I was almost hurt.'
    : rides === 1 ? 'I only had to carry you down once. I have known eggs who made it a habit.'
    : `I carried you down ${rides} times. A stork is meant to deliver the once.`,
  'Welcome home. Now hold still, you are hatching.',
];

const RIDES = [
  "Time's up. Down we go.",
  'Three minutes. I do not make the rules.',
  'We must stop meeting like this.',
  'Same place as usual?',
  'I do have other eggs, you know.',
  'Mind your head.',
];
export const rideLine = (n: number, better: boolean): string =>
  n > 1 && better ? 'Higher than last time. I notice these things.' : RIDES[(n - 1) % RIDES.length]!;

/** Said by whoever is on the ground when the stork drops you off. */
export const againLines: readonly (readonly string[])[] = [
  ['Again, then.', 'Hoo. Good view?', 'The branches are all still there.'],
  ['Back so soon?', 'The bakery missed you.', 'Mind the paint.'],
  ['Up you get.', 'Morning. Again.', 'The geese were asking after you.'],
];

/** One sparrow, with opinions, after a really long drop. */
export const heckles = [
  'Oof.',
  'Gravity: still on.',
  'You were nearly somewhere.',
  'Down is also a direction.',
  'It is all still up there. That is the good news.',
  'I would have flown, personally.',
  'At least you know the way.',
  'The ground says hello.',
  'I looked away. Did you make it?',
  'Eggs do not bounce. Thank you for checking.',
  'That bit is harder than it looks. It also looks hard.',
  'Take your time. Well. Not too much.',
];

/** The leaderboard. */
export const boardWords = {
  title: 'Pecking order',
  asking: 'Asking around...',
  adding: 'Writing you in...',
  nobody: 'Nobody yet. It could be you.',
};
/** Why a name or a climb was not written down. Each has to fit on one line of the card. */
export const refusals = {
  empty: 'Letters or numbers, please.',
  rude: 'The stork will not say that one.',
  unlikely: 'The stork does not believe it.',
  busy: 'There is a queue. Try in a minute.',
  away: 'No answer. Try again?',
};
/** For players with nothing to type on. */
export const spareNames = ['Plucky', 'Wobbles', 'Scramble', 'Sunny Side', 'Soft Boiled', 'Yolanda', 'Eggbert', 'Shelly', 'Benedict', 'Free Range'];
