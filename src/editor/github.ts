/** The few things the editor asks of GitHub. Reading needs no key, because the repository is public. */
export const REPO = 'imtommyroberts/over-easy';

/** What an editor changes: one file, collected in one pull request at a time. */
export interface Work {
  file: string;
  /** What the names of its branches begin with. */
  branch: string;
  /** What the pull request says about itself. */
  body: string;
}
export const SPRITE_WORK: Work = {
  file: 'src/game/art/sprites.ts', branch: 'sprites-',
  body: 'Drawn in the sprite editor. Later edits are added here until this is merged.',
};
export const LEVEL_WORK: Work = {
  file: 'src/game/level/layout.ts', branch: 'levels-',
  body: 'Made in the level editor. Later edits are added here until this is merged.',
};

const KEY = 'over-easy-editor-key';

/** Opens GitHub's form with everything filled in but the repository, which it has no way to fill in. */
export const KEY_FORM = `https://github.com/settings/personal-access-tokens/new?${new URLSearchParams({
  name: 'Over Easy sprite editor',
  description: 'Lets the sprite editor push and merge changes to over-easy.',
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

export async function readFile(work: Work, ref: string): Promise<{ text: string; sha: string }> {
  const f = await repo<{ content: string; sha: string }>(`/contents/${work.file}?ref=${encodeURIComponent(ref)}`);
  const bytes = Uint8Array.from(atob(f.content.replace(/\s/g, '')), (c) => c.charCodeAt(0));
  return { text: new TextDecoder().decode(bytes), sha: f.sha };
}

/** Commit a change to the file, opening a pull request if none is open. */
export async function push(work: Work, change: (text: string) => string, title: string, me: Person): Promise<{ pull: Pull; text: string }> {
  let pull = await openPull(work);
  let branch = pull?.branch ?? '';
  if (!pull) {
    const main = await repo<{ object: { sha: string } }>('/git/ref/heads/main');
    branch = `${work.branch}${Date.now().toString(36)}`;
    await repo('/git/refs', 'POST', { ref: `refs/heads/${branch}`, sha: main.object.sha });
  }
  const file = await readFile(work, branch);
  const text = change(file.text);
  let sha = pull?.sha ?? '';
  if (text !== file.text) {
    const who = { name: me.name, email: `${me.id}+${me.login}@users.noreply.github.com` };
    const done = await repo<{ commit: { sha: string } }>(`/contents/${work.file}`, 'PUT', {
      message: title, branch, sha: file.sha, author: who, committer: who,
      content: btoa(Array.from(new TextEncoder().encode(text), (b) => String.fromCharCode(b)).join('')),
    });
    sha = done.commit.sha;
  }
  if (!pull) {
    const p = await repo<{ number: number; html_url: string }>('/pulls', 'POST', {
      title, head: branch, base: 'main', body: work.body,
    });
    pull = { number: p.number, url: p.html_url, branch, sha };
  }
  return { pull: { ...pull, sha }, text };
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

export async function merge(p: Pull): Promise<void> {
  try {
    await repo(`/pulls/${p.number}/merge`, 'PUT', { merge_method: 'merge', sha: p.sha });
  } catch (e) {
    if (e instanceof Refused && (e.status === 405 || e.status === 409)) throw new Refused(e.status, 'GitHub cannot merge this by itself. Open the pull request to see why.');
    throw e;
  }
  await repo(`/git/refs/heads/${p.branch}`, 'DELETE').catch(() => {});
}
