/** The words players read, the text editor's way of rewriting them, and how it gets them to GitHub. */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, test } from 'node:test';
import { LAYOUT_FILE, setKey, TEXT_FILE } from '../src/editor/github.ts';
import { birdsIn, carryWords, climbIn, replaceClimb } from '../src/editor/layoutfile.ts';
import { LevelStore } from '../src/editor/levelstore.ts';
import { faults, pictured, picture, rehearse } from '../src/editor/stage.ts';
import { joined, linesOf, readTexts, replaceText } from '../src/editor/textfile.ts';
import { TextStore } from '../src/editor/textstore.ts';
import { buildLevel } from '../src/game/level/index.ts';
import { readClimb, writeClimb } from '../src/game/level/things.ts';
import { TEXT } from '../src/game/text.ts';
import { worded } from '../tools/page.ts';
import { PretendGitHub } from './pretend.ts';

const root = join(import.meta.dirname, '..');
const read = (path: string): string => readFileSync(join(root, path), 'utf8');
const file = read(TEXT_FILE);
/** The frozen climbs, so that moving a bird in the real ones cannot fail a test about GitHub. */
const layout = `export const COURSE = 1;\n${read('test/course.ts')}`;
const [OWL, NAME] = ['The owl/First meeting', 'The names of the climbs/First climb'];

test('the editor can read every text, and writes back what it read', () => {
  const texts = readTexts(file);
  assert.deepEqual(texts.map((t) => t.id), Object.keys(TEXT));
  for (const { id, text } of texts) {
    assert.ok([2, 3].includes(id.split('/').length), `${id} should be Place/What it is or Place/What it is/Which one`);
    assert.equal(text, TEXT[id as keyof typeof TEXT]);
    assert.equal(replaceText(file, id, text), file);
    assert.equal(joined(linesOf(text), text), text);
  }
});

test('changing one text leaves the rest of the file alone', () => {
  const after = readTexts(replaceText(file, OWL, '\nHoo.\nHoo?\n'));
  assert.equal(after.find((t) => t.id === OWL)!.text, '\nHoo.\nHoo?\n');
  assert.deepEqual(after.filter((t) => t.id !== OWL), readTexts(file).filter((t) => t.id !== OWL));
  for (const bad of ['`; alert(1); `', '${alert(1)}', 'a\\', '\na list\n']) assert.throws(() => replaceText(file, NAME, bad));
  assert.throws(() => replaceText(file, OWL, 'not a list'));
  assert.throws(() => replaceText(file, 'The owl/Missing', 'Hoo.'));
});

/** What the editor would complain about. Anything here would be cut off, spill out of its box or show a question mark. */
test('everything a player reads can be drawn, and fits where it goes', () => {
  for (const [id, text] of Object.entries(TEXT)) {
    faults(id, text).forEach((fault, n) => assert.equal(fault, '', `${id}, line ${n + 1}: ${fault}`));
    assert.ok(pictured(id), `${id} is not in any of the pictures in src/editor/stage.ts, so the text editor cannot show it or say whether it fits`);
  }
  for (const b of buildLevel().birds) assert.deepEqual(faults('', b.line, { climb: 0, hat: b.hat }), [''], b.line);
});

test('the editor says what is wrong with a text', () => {
  const wrong = (id: string, text: string): string[] => {
    const was = TEXT[id as keyof typeof TEXT];
    rehearse(id, text);
    const out = faults(id, text);
    rehearse(id, was);
    return out;
  };
  assert.match(wrong(NAME, 'The Very Long Name of a Particular Wood')[0]!, /^Too wide for its place by about \d+ letters/);
  assert.match(wrong(NAME, 'Café')[0]!, /no letter for é/);
  assert.match(wrong(NAME, ' ')[0]!, /cannot be empty/);
  assert.match(wrong('The first screen/Carry on', 'and carry on, if you would be so very kind, from {climb}')[0]!, /Too wide/);
  assert.match(wrong('The first screen/Best time', '{tim}')[0]!, /nothing to fill in for \{tim\}. It knows \{time\}/);
  assert.match(wrong('The card at the end/Button/Play again', 'Go around once more')[0]!, /together with what is around it/);
  assert.match(wrong('Adding your name/Suggested names', '\nPlucky\nBartholomewina\n').join('|'), /^\|Too long by 2 letters/);
  assert.deepEqual(wrong(OWL, `\nHoo.\n${'Hoo hoo hoo hoo. '.repeat(20).trim()}\n{how to play}\n`).map((f) => f.replace(/\d+/, 'n')), ['', 'Too long: it takes n lines, and a bubble has room for 5.', '']);
  assert.match(faults('', 'So "they" say', { climb: 0, hat: 'none' })[0]!, /cannot use "/);
  assert.match(faults('', 'na '.repeat(40).trim(), { climb: 0, hat: 'none' })[0]!, /can say 90/);
  assert.match(wrong('Around the game/Browser tab', 'Café').join(), /^$/, 'the browser has every letter');
});

test('a picture shows the line that is being written', () => {
  const [a, b] = [0, 1].map((n) => picture(OWL, TEXT[OWL as keyof typeof TEXT], n)!.picture.data);
  assert.notDeepEqual(a, b);
  rehearse(NAME, 'Somewhere');
  const said = picture(NAME, 'Somewhere', 0)!.picture.data;
  rehearse(NAME, TEXT[NAME as keyof typeof TEXT]);
  assert.notDeepEqual(picture(NAME, '', 0)!.picture.data, said);
});

/** So that Tommy can change any of it in the editor, including whatever is added later. */
test('all the words are in the list, where the editor can find them', () => {
  const files = ['main.ts', ...readdirSync(join(root, 'src/game'), { recursive: true, encoding: 'utf8' }).map((f) => `game/${f.replaceAll('\\', '/')}`)
    // Sprites have names, and the climbs have notes for whoever arranges them, but players see neither.
    .filter((f) => f.endsWith('.ts') && !/^game\/(art\/|level\/|text\.ts)/.test(f))];
  assert.ok(files.length > 20);
  const names = new Set([...Object.keys(TEXT).flatMap((id) => id.split('/')), ...Object.values(TEXT).flatMap((t) => [...t.matchAll(/\{(.+?)\}/g)].map((m) => m[1]))]);
  for (const f of files) {
    const code = readFileSync(join(root, 'src', f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1').replace(/^import .*$/gm, '');
    const why = `src/${f} has words of its own: put them in src/game/text.ts, and fetch them with say()`;
    for (const m of code.matchAll(/'((?:[^'\\\n]|\\.)*)'|`((?:[^`\\]|\\.)*)`|"((?:[^"\\\n]|\\.)*)"/g)) {
      const text = (m[1] ?? m[2] ?? m[3]!).replace(/\$\{[^}]*\}/g, '');
      // The names of sprites and texts, questions for the browser, and parts of names.
      if (/^[A-Z][^/]*\//.test(text) || /^\(.*\)$/.test(text) || names.has(text)) continue;
      assert.doesNotMatch(text, /[a-z]{2,}[.,!?:]* [a-z]{2,}/i, `${why}. Found "${text}"`);
    }
    assert.doesNotMatch(code, /(?:\bdrawText\(\w+, |\bnote\(|(?<!script)\.say\(|\b(?:label|text|line): )['"`][A-Za-z]/, why);
  }
  assert.match(read('index.html'), /<title>\{\{.+\}\}<\/title>/);
  assert.ok(worded('<title>{{Around the game/Browser tab}}</title>').length > '<title></title>'.length);
  for (const page of ['', '8-bit/', '16-bit/', '32-bit/']) assert.doesNotMatch(worded(read(`${page}index.html`)), /\{\{/);
});

test('every text is used by the game', () => {
  const code = ['index.html', '8-bit/index.html', '16-bit/index.html', '32-bit/index.html', 'src/main.ts', ...readdirSync(join(root, 'src/game'), { encoding: 'utf8' }).filter((f) => f.endsWith('.ts') && f !== 'text.ts').map((f) => `src/game/${f}`)].map(read).join('\n');
  for (const id of Object.keys(TEXT)) {
    // Either the whole name, or its beginning with the rest filled in.
    const parts = id.split('/');
    const ways = [id, ...parts.slice(1).map((_, i) => `${parts.slice(0, i + 1).join('/')}/\${`)];
    assert.ok(ways.some((w) => code.includes(w)), `Nothing says ${id}`);
  }
});

// ---------------------------------------------------------------- GitHub

const kept = new Map<string, string>();
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
  getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k),
} });
let hub: PretendGitHub;
beforeEach(() => {
  kept.clear();
  setKey('pretend');
  hub = new PretendGitHub({ [TEXT_FILE]: file, [LAYOUT_FILE]: layout });
  globalThis.fetch = hub.fetch;
});
async function open<T extends TextStore | LevelStore>(store: T): Promise<T> {
  await store.signIn();
  await store.load();
  return store;
}
const TOWN = climbIn(layout, 'town')!;
const said = (climb: 'woods' | 'town' | 'sky', ref = 'main'): string[] => birdsIn(readClimb(climbIn(hub.at(ref)[LAYOUT_FILE]!, climb)!, ['woods', 'town', 'sky'].indexOf(climb))).map((b) => b.s.say!);
const reworded = (text: string, from: string, to: string): string => {
  assert.ok(text.includes(from));
  return text.replace(from, to);
};

test('words and birds are pushed together, and merged', async () => {
  const s = await open(new TextStore());
  s.edit(NAME, 'The Undergrowth');
  s.edit('The town/Bird 2', 'Mind the pegs.');
  s.edit('The owl/Meeting again', '\nHoo.\nWho?\n');
  assert.deepEqual(s.stuck, []);
  await s.push(s.edited);
  assert.deepEqual([s.edited, s.waiting.size, hub.pulls.length], [[], 3, 1]);
  assert.match(hub.pulls[0]!.branch, /^text-/);
  assert.equal(readTexts(hub.at('main')[TEXT_FILE]!).find((t) => t.id === NAME)!.text, TEXT[NAME as keyof typeof TEXT], 'nothing is live yet');

  // Opened again, it carries on with the same pull request.
  const again = await open(new TextStore());
  assert.equal(again.text(NAME), 'The Undergrowth');
  assert.deepEqual([...again.waiting].sort(), [NAME, 'The owl/Meeting again', 'The town/Bird 2'].sort());
  again.edit(NAME, 'The Bushes');
  await again.push([NAME]);
  assert.equal(hub.pulls.length, 1);
  await again.merge();
  assert.deepEqual([again.merged, again.pull], [true, null]);
  assert.equal(said('town')[1], 'Mind the pegs.');
  const now = readTexts(hub.at('main')[TEXT_FILE]!);
  assert.equal(now.find((t) => t.id === NAME)!.text, 'The Bushes');
  assert.deepEqual(now.filter((t) => ![NAME, 'The owl/Meeting again'].includes(t.id)), readTexts(file).filter((t) => ![NAME, 'The owl/Meeting again'].includes(t.id)));
});

test('an edit is kept back while something is wrong with it, or somebody else has changed the same text', async () => {
  const s = await open(new TextStore());
  s.edit(NAME, 'Café');
  s.edit('The owl/Meeting again', '\nHoo.\n');
  assert.deepEqual(s.stuck, [NAME]);
  hub.change('main', TEXT_FILE, (t) => replaceText(t, 'The owl/Meeting again', '\nOh, hello.\n'));
  await assert.rejects(s.push(['The owl/Meeting again']), /has changed on GitHub/);
  const later = await open(new TextStore());
  assert.deepEqual(later.stuck.sort(), [NAME, 'The owl/Meeting again'].sort());
  later.insist('The owl/Meeting again');
  assert.deepEqual(later.stuck, [NAME]);
  await later.push(['The owl/Meeting again']);
  assert.deepEqual(later.edited, [NAME]);
});

test('an edit to what a bird says finds the bird again when the list has changed', async () => {
  const s = await open(new TextStore());
  s.edit('The town/Bird 2', 'Mind the pegs.');
  hub.change('main', LAYOUT_FILE, (t) => reworded(t, 'bird x=200 h=16', 'bird x=20 h=300 face=1 hat=cap say="New here."\nbird x=200 h=16'));
  const later = await open(new TextStore());
  assert.deepEqual(later.edited, ['The town/Bird 3']);
  assert.deepEqual(later.stuck, []);
  hub.change('main', LAYOUT_FILE, (t) => t.replace(/bird .*Mind the washing.*\n/, ''));
  const after = await open(new TextStore());
  assert.deepEqual(after.stuck, ['The town/Bird 3'], 'the bird has gone, and another has its number');
});

test('climbs being rearranged take on new words, and keep their own', async () => {
  const levels = await open(new LevelStore());
  const mine = reworded(reworded(levels.text(1), 'bird x=10 h=122', 'bird x=60 h=122'), 'Stairs? What are stairs?', 'Stairs?');
  levels.edit(1, mine);

  const s = await open(new TextStore());
  s.edit('The town/Bird 2', 'Mind the pegs.');
  s.edit('The town/Bird 3', 'What is a stair?');
  await s.push(s.edited);
  await s.merge();

  const later = await open(new LevelStore());
  assert.ok(!later.overtaken(1));
  assert.equal(later.text(1), reworded(mine, 'Mind the washing.', 'Mind the pegs.'));
  assert.equal(carryWords(TOWN, reworded(TOWN, 'crate x=134', 'crate x=130'), TOWN, 1), null, 'only words can be carried across');
});

for (const first of ['words', 'levels'] as const) {
  test(`words and climbs changed at the same time both arrive, ${first} first`, async () => {
    const s = await open(new TextStore());
    s.edit('The town/Bird 2', 'Mind the pegs.');
    s.edit(NAME, 'The Undergrowth');
    await s.push(s.edited);
    const levels = await open(new LevelStore());
    levels.edit(1, reworded(levels.text(1), 'bird x=10 h=122', 'bird x=60 h=122'));
    await levels.push(true);

    const [a, b] = first === 'words' ? [s, levels] : [levels, s];
    await a.merge();
    assert.ok(a.merged);
    // The second one cannot be merged as it is, so it is put on top of the first and has to be tested again.
    await b.merge();
    assert.ok(!b.merged && b.pull);
    assert.equal(b.waiting.size, first === 'words' ? 1 : 2);
    await b.merge();
    assert.ok(b.merged && !b.pull);

    const now = hub.at('main');
    assert.match(now[LAYOUT_FILE]!, /bird x=60 h=122 .*say="Mind the pegs\."/);
    assert.match(now[LAYOUT_FILE]!, /COURSE = 2;/);
    assert.equal(readTexts(now[TEXT_FILE]!).find((t) => t.id === NAME)!.text, 'The Undergrowth');
    assert.equal(writeClimb(readClimb(climbIn(now[LAYOUT_FILE]!, 'town')!, 1)), climbIn(now[LAYOUT_FILE]!, 'town'));
  });
}

test('a pull request that cannot be put right is left alone', async () => {
  const s = await open(new TextStore());
  s.edit('The town/Bird 2', 'Mind the pegs.');
  await s.push(s.edited);
  hub.change('main', LAYOUT_FILE, (t) => replaceClimb(t, 'town', '\n# Nobody lives here now.\n'));
  const { sha } = s.pull!;
  await assert.rejects(s.merge(), /cannot merge this by itself/);
  assert.equal(s.pull!.sha, sha);
});
