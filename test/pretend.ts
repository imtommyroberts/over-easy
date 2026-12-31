/** Just enough of GitHub, kept in memory, for the editors to push to and merge from. */
import { REPO } from '../src/editor/github.ts';

interface Commit {
  files: Record<string, string>;
  parents: string[];
}

export class PretendGitHub {
  commits = new Map<string, Commit>();
  refs = new Map<string, string>();
  pulls: { number: number; branch: string; title: string; open: boolean }[] = [];
  asked: string[] = [];
  private trees = new Map<string, Record<string, string>>();
  private n = 0;

  constructor(files: Record<string, string>) {
    this.refs.set('main', this.commit(files, []));
  }

  commit(files: Record<string, string>, parents: string[]): string {
    const sha = `c${++this.n}`;
    this.commits.set(sha, { files: { ...files }, parents });
    this.trees.set(`t${sha}`, files);
    return sha;
  }
  at(ref: string): Record<string, string> {
    return this.commits.get(this.refs.get(ref) ?? ref)!.files;
  }
  /** Somebody else changes a file on a branch. */
  change(ref: string, path: string, how: (text: string) => string): void {
    const files = this.at(ref);
    this.refs.set(ref, this.commit({ ...files, [path]: how(files[path]!) }, [this.refs.get(ref)!]));
  }

  private past(sha: string): string[] {
    return [sha, ...this.commits.get(sha)!.parents.flatMap((p) => this.past(p))];
  }
  private base(a: string, b: string): string {
    const known = new Set(this.past(a));
    return this.past(b).filter((c) => known.has(c)).sort((x, y) => Number(y.slice(1)) - Number(x.slice(1)))[0]!;
  }

  /** The files merged, or null if the same or neighbouring lines have changed on both sides. */
  private merged(ours: string, theirs: string): Record<string, string> | null {
    const [was, a, b] = [this.base(ours, theirs), ours, theirs].map((c) => this.commits.get(c)!.files) as [Record<string, string>, Record<string, string>, Record<string, string>];
    const out = { ...b };
    for (const path of Object.keys(a)) {
      if (a[path] === was[path] || a[path] === b[path]) continue;
      if (b[path] !== was[path]) return null;
      out[path] = a[path]!;
    }
    return out;
  }

  answer(method: string, path: string, body: Record<string, unknown> = {}): { status: number; json: unknown } {
    this.asked.push(`${method} ${path}`);
    const ok = (json: unknown): { status: number; json: unknown } => ({ status: 200, json });
    if (path === '/user') return ok({ login: 'tester', id: 7, name: 'Tester' });
    if (path === `/repos/${REPO}`) return ok({ permissions: { push: true } });
    const rest = path.slice(`/repos/${REPO}`.length);
    let m: RegExpExecArray | null;
    if (rest.startsWith('/pulls?')) {
      return ok(this.pulls.filter((p) => p.open).map((p) => ({ number: p.number, html_url: `https://example.com/${p.number}`, head: { ref: p.branch, sha: this.refs.get(p.branch), repo: { full_name: REPO } } })));
    }
    if (rest === '/pulls') {
      this.pulls.push({ number: this.pulls.length + 1, branch: body.head as string, title: body.title as string, open: true });
      return ok({ number: this.pulls.length, html_url: `https://example.com/${this.pulls.length}` });
    }
    if ((m = /^\/pulls\/(\d+)\/merge$/.exec(rest))) {
      const p = this.pulls[Number(m[1]) - 1]!;
      const [head, main] = [this.refs.get(p.branch)!, this.refs.get('main')!];
      const files = this.merged(head, main);
      if (!files || body.sha !== head) return { status: 405, json: { message: 'Pull Request is not mergeable' } };
      this.refs.set('main', this.commit(files, [main, head]));
      p.open = false;
      return ok({ merged: true });
    }
    if ((m = /^\/contents\/([^?]+)(?:\?ref=(.+))?$/.exec(rest))) {
      const file = m[1]!;
      if (method === 'PUT') {
        const branch = body.branch as string;
        this.change(branch, file, () => Buffer.from(body.content as string, 'base64').toString());
        return ok({ commit: { sha: this.refs.get(branch) } });
      }
      const text = this.at(decodeURIComponent(m[2]!))[file];
      return text === undefined ? { status: 404, json: { message: 'Not Found' } } : ok({ content: Buffer.from(text).toString('base64'), sha: 'blob' });
    }
    if ((m = /^\/git\/ref\/heads\/(.+)$/.exec(rest))) return ok({ object: { sha: this.refs.get(m[1]!) } });
    if (rest === '/git/refs') {
      this.refs.set((body.ref as string).replace('refs/heads/', ''), body.sha as string);
      return ok({});
    }
    if ((m = /^\/git\/refs\/heads\/(.+)$/.exec(rest))) {
      if (method === 'DELETE') this.refs.delete(m[1]!);
      else this.refs.set(m[1]!, body.sha as string);
      return ok({});
    }
    if ((m = /^\/compare\/(.+)\.\.\.(.+)$/.exec(rest))) return ok({ merge_base_commit: { sha: this.base(m[1]!, m[2]!) } });
    if ((m = /^\/git\/commits\/(.+)$/.exec(rest))) return ok({ tree: { sha: `t${m[1]}` } });
    if (rest === '/git/trees') {
      const files = { ...this.trees.get(body.base_tree as string)! };
      for (const f of body.tree as { path: string; content: string }[]) files[f.path] = f.content;
      this.trees.set(`t${++this.n}`, files);
      return ok({ sha: `t${this.n}` });
    }
    if (rest === '/git/commits') return ok({ sha: this.commit(this.trees.get(body.tree as string)!, body.parents as string[]) });
    if (rest.endsWith('/check-runs')) return ok({ check_runs: [{ status: 'completed', conclusion: 'success', app: { slug: 'github-actions' } }] });
    return { status: 404, json: { message: `Nothing pretends to be ${method} ${path}` } };
  }

  /** Stands in for the browser's own `fetch`. */
  fetch = async (url: string | URL | Request, init: RequestInit = {}): Promise<Response> => {
    const { status, json } = this.answer(init.method ?? 'GET', String(url).replace('https://api.github.com', ''), init.body ? JSON.parse(String(init.body)) as Record<string, unknown> : {});
    return new Response(JSON.stringify(json), { status });
  };
}
