/** The few things the editor asks of GitHub. Reading needs no key, because the repository is public. */
export const REPO = 'imtommyroberts/over-easy';

/** What an editor changes: these files, collected in one pull request at a time. */
export interface Work {
  files: readonly string[];
  /** What the names of its branches begin with. */
  branch: string;
  /** What the pull request says about itself. */
  body: string;
}
export const SPRITES_FILE = 'src/game/art/sprites.ts';
export const LAYOUT_FILE = 'src/game/level/layout.ts';
export const TEXT_FILE = 'src/game/text.ts';

export const SPRITE_WORK: Work = {
  files: [SPRITES_FILE], branch: 'sprites-',
  body: 'Drawn in the sprite editor. Later edits are added here until this is merged.',
};
/** The same for 8-bit, which is the game's own style, and for the 16-bit woods. */
export const spriteWork = (bits: number): Work => (bits === 32 ? SPRITE_WORK : { ...SPRITE_WORK, files: [`src/game/art/sprites${bits}.ts`], branch: `sprites${bits}-` });
export const LEVEL_WORK: Work = {
  files: [LAYOUT_FILE], branch: 'levels-',
  body: 'Made in the level editor. Later edits are added here until this is merged.',
};
/** What the birds in the climbs say is in the level file. */
export const TEXT_WORK: Work = {
  files: [TEXT_FILE, LAYOUT_FILE], branch: 'text-',
  body: 'Written in the text editor. Later edits are added here until this is merged.',
};

const KEY = 'over-easy-editor-key';

/** Opens GitHub's form with everything filled in but the repository, which it has no way to fill in. */
export const KEY_FORM = `https://github.com/settings/personal-access-tokens/new?${new URLSearchParams({
  name: 'Over Easy editors',
  description: 'Lets the sprite, level and text editors push and merge changes to over-easy.',
  target_name: REPO.split('/')[0]!,
  expires_in: '90',
  contents: 'write',
  pull_requests: 'write',
})}`;

export class Refused extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export interface Pull {
  number: number;
  url: string;
  branch: string;
  sha: string;
}

export interface Person {
  login: string;
  id: number;
  name: string;
}

export type Checks = 'running' | 'passed' | 'failed';

export const getKey = (): string => localStorage.getItem(KEY) ?? '';
export const setKey = (key: string): void => (key ? localStorage.setItem(KEY, key) : localStorage.removeItem(KEY));

async function ask<T>(path: string, method = 'GET', body?: unknown, key = getKey()): Promise<T> {
  const headers: Record<string, string> = { accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28' };
  if (key) headers.authorization = `Bearer ${key}`;
  if (body) headers['content-type'] = 'application/json';
  let res: Response;
  try {
    res = await fetch(`https://api.github.com${path}`, { method, headers, cache: 'no-store', body: body ? JSON.stringify(body) : undefined });
  } catch {
    throw new Refused(0, 'Could not reach GitHub. Your edits are still saved in this browser.');
  }
  if (res.ok) return (res.status === 204 ? null : await res.json()) as T;
  const said = ((await res.json().catch(() => ({}))) as { message?: string }).message ?? '';
  if (res.status === 401) throw new Refused(401, 'GitHub did not accept the key. It may have expired. Connect again with a new one.');
  if (res.status === 403 && /rate limit/i.test(said)) throw new Refused(429, 'GitHub has had too many requests from here. Try again later, or connect to raise the limit.');
  if ((res.status === 403 || res.status === 404) && method !== 'GET') {
    throw new Refused(403, 'The key is not allowed to do that. It needs the over-easy repository, with write access to contents and pull requests.');
  }
  throw new Refused(res.status, `GitHub said: ${said || res.status}`);
}

const repo = <T>(path: string, method?: string, body?: unknown): Promise<T> => ask<T>(`/repos/${REPO}${path}`, method, body);

/** Who a key belongs to. Throws unless they can write to the repository. */
export async function whoIs(key: string): Promise<Person> {
  const me = await ask<{ login: string; id: number; name: string | null }>('/user', 'GET', undefined, key);
  const r = await ask<{ permissions?: { push?: boolean } }>(`/repos/${REPO}`, 'GET', undefined, key);
  if (!r.permissions?.push) throw new Refused(403, `${me.login} cannot write to ${REPO}.`);
  return { login: me.login, id: me.id, name: me.name || me.login };
}

/** The pull request that is collecting edits, if one is open. */
export async function openPull(work: Work): Promise<Pull | null> {
  const all = await repo<{ number: number; html_url: string; head: { ref: string; sha: string; repo: { full_name: string } | null } }[]>('/pulls?state=open&per_page=100');
  // Anybody can open a pull request from their own copy, so only look at branches of this repository.
  const p = all.find((x) => x.head.repo?.full_name === REPO && x.head.ref.startsWith(work.branch));
  return p ? { number: p.number, url: p.html_url, branch: p.head.ref, sha: p.head.sha } : null;
}

export async function readFile(path: string, ref: string): Promise<{ text: string; sha: string }> {
  const f = await repo<{ content: string; sha: string }>(`/contents/${path}?ref=${encodeURIComponent(ref)}`);
  const bytes = Uint8Array.from(atob(f.content.replace(/\s/g, '')), (c) => c.charCodeAt(0));
  return { text: new TextDecoder().decode(bytes), sha: f.sha };
}

const signed = (me: Person): { name: string; email: string } => ({ name: me.name, email: `${me.id}+${me.login}@users.noreply.github.com` });

/** Commit a change to the files, opening a pull request if none is open. Gives back each of them as it is now. */
export async function push(work: Work, change: (text: string, path: string) => string, title: string, me: Person): Promise<{ pull: Pull; texts: string[] }> {
  let pull = await openPull(work);
  let branch = pull?.branch ?? '';
  if (!pull) {
    const main = await repo<{ object: { sha: string } }>('/git/ref/heads/main');
    branch = `${work.branch}${Date.now().toString(36)}`;
    await repo('/git/refs', 'POST', { ref: `refs/heads/${branch}`, sha: main.object.sha });
  }
  // Find out whether every change can be made before making any.
  const files = await Promise.all(work.files.map((path) => readFile(path, branch)));
  const texts = files.map((f, i) => change(f.text, work.files[i]!));
  let sha = pull?.sha ?? '';
  for (const [i, path] of work.files.entries()) {
    if (texts[i] === files[i]!.text) continue;
    const done = await repo<{ commit: { sha: string } }>(`/contents/${path}`, 'PUT', {
      message: title, branch, sha: files[i]!.sha, author: signed(me), committer: signed(me),
      content: btoa(Array.from(new TextEncoder().encode(texts[i]), (b) => String.fromCharCode(b)).join('')),
    });
    sha = done.commit.sha;
  }
  if (!pull) {
    const p = await repo<{ number: number; html_url: string }>('/pulls', 'POST', {
      title, head: branch, base: 'main', body: work.body,
    });
    pull = { number: p.number, url: p.html_url, branch, sha };
  }
  return { pull: { ...pull, sha }, texts };
}

/** How the tests are getting on, or null if none have started. */
export async function checks(sha: string): Promise<Checks | null> {
  type Runs = { check_runs: { status: string; conclusion: string | null; app: { slug: string } }[] };
  const path = `/repos/${REPO}/commits/${sha}/check-runs`;
  // Keys of this kind are sometimes refused here, though anybody may look without one.
  const all = await ask<Runs>(path).catch(() => ask<Runs>(path, 'GET', undefined, ''));
  // Cloudflare's build of the leaderboard fails on every branch but `main`, and has nothing to do with sprites.
  const runs = all.check_runs.filter((r) => r.app.slug === 'github-actions');
  if (!runs.length) return null;
  if (runs.some((r) => ['failure', 'timed_out', 'cancelled', 'action_required'].includes(r.conclusion ?? ''))) return 'failed';
  return runs.some((r) => r.status !== 'completed') ? 'running' : 'passed';
}

/** How a file was when a pull request and `main` parted, and how each of them has it now. */
export interface Versions {
  base: string;
  ours: string;
  theirs: string;
}
/** Makes one file out of the two, or gives up by returning null. */
type Mix = (v: Versions, path: string) => string | null;

const clashed = 'GitHub cannot merge this by itself. Open the pull request to see why.';

/**
 * Two editors can change lines next to each other, which git will not put together. The editor knows what the
 * lines mean, so it does that itself: the pull request becomes `main` with the edits made again on top.
 */
async function catchUp(work: Work, p: Pull, mix: Mix, me: Person): Promise<Pull | null> {
  const main = (await repo<{ object: { sha: string } }>('/git/ref/heads/main')).object.sha;
  const base = (await repo<{ merge_base_commit: { sha: string } }>(`/compare/${main}...${p.sha}`)).merge_base_commit.sha;
  if (base === main) return null;
  const tree: { path: string; mode: string; type: string; content: string }[] = [];
  for (const path of work.files) {
    const [was, ours, theirs] = await Promise.all([base, p.sha, main].map(async (ref) => (await readFile(path, ref)).text));
    const content = mix({ base: was!, ours: ours!, theirs: theirs! }, path);
    if (content === null) return null;
    tree.push({ path, mode: '100644', type: 'blob', content });
  }
  const { sha: from } = (await repo<{ tree: { sha: string } }>(`/git/commits/${main}`)).tree;
  const whole = await repo<{ sha: string }>('/git/trees', 'POST', { base_tree: from, tree });
  const commit = await repo<{ sha: string }>('/git/commits', 'POST', {
    message: 'Catch up with main', tree: whole.sha, parents: [p.sha, main], author: signed(me), committer: signed(me),
  });
  await repo(`/git/refs/heads/${p.branch}`, 'PATCH', { sha: commit.sha });
  return { ...p, sha: commit.sha };
}

/**
 * Merge a pull request. Null means it is done. If it was out of date in a way that could be put right, this
 * gives back the pull request as it is now, whose tests have to pass again first.
 */
export async function merge(work: Work, p: Pull, mix: Mix, me: Person | null): Promise<Pull | null> {
  try {
    await repo(`/pulls/${p.number}/merge`, 'PUT', { merge_method: 'merge', sha: p.sha });
  } catch (e) {
    if (!(e instanceof Refused) || (e.status !== 405 && e.status !== 409)) throw e;
    const fresh = me && (await catchUp(work, p, mix, me));
    if (fresh) return fresh;
    throw new Refused(e.status, clashed);
  }
  await repo(`/git/refs/heads/${p.branch}`, 'DELETE').catch(() => {});
  return null;
}

/** The part of an editor's store that has to do with GitHub. */
export abstract class Desk {
  me: Person | null = null;
  pull: Pull | null = null;
  checks: Checks | null = null;
  /** Just merged, and nothing pushed since. */
  merged = false;

  async signIn(): Promise<void> {
    const key = getKey();
    this.me = key ? await whoIs(key) : null;
  }

  async check(): Promise<void> {
    if (this.pull) this.checks = await checks(this.pull.sha);
  }

  protected pushed(pull: Pull): void {
    this.pull = pull;
    this.checks = null;
    this.merged = false;
  }

  /** True once it is merged. False if it had to be brought up to date first, and has to be tested again. */
  protected async land(work: Work, mix: Mix = () => null): Promise<boolean> {
    const fresh = await merge(work, this.pull!, mix, this.me);
    this.pull = fresh;
    this.checks = null;
    this.merged = !fresh;
    return !fresh;
  }
}
