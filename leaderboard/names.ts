/**
 * What may go on the leaderboard as a name. The game uses this to answer at once; the service uses the
 * same file to have the last word, because anything in a browser can be bypassed.
 *
 * This folder is deployed by itself, so nothing in it may import from outside it.
 */
export const NAME_LENGTH = 12;

/** Keep what the game's pixel font can draw. Safe to run on every keystroke. */
export const tidyName = (raw: string): string =>
  raw.normalize('NFKD').replace(/[\u2018\u2019]/g, "'").replace(/[^A-Za-z0-9 '.!?&-]/g, '').replace(/\s+/g, ' ').trimStart().slice(0, NAME_LENGTH);

// The lists are in rot13 so that nobody reading the code has to look at them.
const unscramble = (s: string): string[] =>
  s.trim().split(' ').map((w) => w.replace(/[a-z]/g, (c) => String.fromCharCode(((c.charCodeAt(0) - 84) % 26) + 97)));

/** Refused wherever they appear, even inside another word. */
const ANYWHERE = unscramble(
  'shpx shx cuhpx fuvg phag avttre avttn avtyrg snttbg sntbg juber jnax gjng ovgpu obyybpx nffubyr nefrubyr ' +
  'zbgures qvpxurnq pbpxfhpx wvmm oybjwbo unaqwbo qvyqb chffl cbea uvgyre puvyqzbyrfg crqbcuvyr cnrqbcuvyr genaal ' +
  'jrgonpx gbjryurnq enturnq ornare tbyyvjbt furznyr xvyylbhefrys znfgheong rwnphyng pyvgbevf ohggcyht tnatonat ' +
  'ohxxnxr ',
);
/** Refused only as a whole word: they also turn up inside innocent ones, like Cassie, Grape and Hancock. */
const ALONE = unscramble(
  'nff nefr nffrf nefrf phz phzf pbpx pbpxf qvpx qvpxf qvx cevpx gvg gvgf gvggvrf fyhg fynt fyntf fxnax encr ' +
  'encrf encrq encre encvfg snt sntf pbba pbbaf fcvp fcvpf tbbx tbbxf cnxv cnxvf qlxr qlxrf anmv anmvf xlf xxx ' +
  'nany nahf cravf intvan int frzra fcrez fchax obare obbo obbof ubr ergneq ergneqf ergneqrq gneq fcnfgvp fcnm ' +
  'zbat zbatf crqb crqbf cnrqb cnrqbf cvff onfgneq ohttre gbffre xabo oryyraq zvatr abapr abaprf arteb artebf avt ' +
  'avtf avtn avtnf qnexvr nob nobf wnc wncf tlccb cvxrl xnssve zvys uragnv vaprfg frk frkl betnfz cbbs cbbsf ' +
  'cbbsgre fhvpvqr puvax puvaxf xvxr xvxrf ',
);

/** Letters people swap in to get round a filter. */
const LOOKS_LIKE: Record<string, string> = {
  a: 'a4@', b: 'b8', c: 'ck', e: 'e3', g: 'g69', i: 'i1!l', k: 'kc', l: 'l1!i', o: 'o0', s: 's5z$', t: 't7', u: 'uv', z: 'zs2',
};
/** Each letter may be disguised, and may be repeated. */
const pattern = (word: string): string => [...word].map((c) => `[${LOOKS_LIKE[c] ?? c}]+`).join('');
const anywhere = new RegExp(ANYWHERE.map(pattern).join('|'));
const alone = new RegExp(`^(?:${ALONE.map(pattern).join('|')})$`);

/** The words of a name, plus any run of scraps ("f u", "k") joined back together. */
function readings(name: string): string[] {
  const words = name.toLowerCase().split(/[^a-z0-9!]+/).filter(Boolean);
  const out = [...words];
  let run = '';
  let parts = 0;
  for (const w of [...words, '']) {
    if (w && w.length <= 3) {
      run += w;
      parts++;
      continue;
    }
    if (parts > 1) out.push(run);
    run = '';
    parts = 0;
  }
  // "Tit!" is still a word with a shout on the end, and "tit99" is a word with a number on it.
  return out.flatMap((w) => [w, w.replace(/^[0-9!]+|[0-9!]+$/g, '')]).filter(Boolean);
}

/** Innocent bystanders. The first three are birds. */
const FINE = /\b(?:blue tits?|great tits?|coal tits?|scunthorpe|shiitake|snigger|matsushita)\b/g;

export const isRude = (name: string): boolean => readings(name.toLowerCase().replace(FINE, ' ')).some((w) => anywhere.test(w) || alone.test(w));

/** The name to store, or why not. */
export function checkName(raw: string): { name: string } | { problem: 'empty' | 'rude' } {
  const name = tidyName(raw).trim();
  if (!/[A-Za-z0-9]/.test(name)) return { problem: 'empty' };
  return isRude(name) ? { problem: 'rude' } : { name };
}
