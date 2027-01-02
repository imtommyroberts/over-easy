/** Development server: strips types on the way out and reloads the page when anything changes. */
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { watch } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { extname, join, normalize } from 'node:path';
import type { ServerResponse } from 'node:http';
import { worded } from './page.ts';

const root = join(import.meta.dirname, '..');
const port = Number(process.env.PORT ?? 5173);
const types: Record<string, string> = { '.html': 'text/html', '.ts': 'text/javascript', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png' };
const listeners = new Set<ServerResponse>();
const reload = `<script>new EventSource('/__reload').onmessage = () => location.reload()</script>`;

createServer(async (req, res) => {
  const url = decodeURIComponent((req.url ?? '/').split('?')[0]!);
  if (url === '/__reload') {
    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' });
    listeners.add(res);
    req.on('close', () => listeners.delete(res));
    return;
  }
  if (['/editor', '/editor/levels', '/editor/text', '/editor/8-bit', '/editor/16-bit', '/editor/32-bit', '/8-bit', '/16-bit', '/32-bit'].includes(url)) return void res.writeHead(302, { location: `${url}/` }).end();
  const path = join(root, normalize(url.endsWith('/') ? `${url}index.html` : url));
  if (!path.startsWith(root)) return void res.writeHead(403).end();
  try {
    let body: string | Buffer = await readFile(path);
    const ext = extname(path);
    if (ext === '.ts') body = stripTypeScriptTypes(body.toString());
    if (url.endsWith('/')) body = worded(body.toString()).replace('</body>', `${reload}</body>`);
    res.writeHead(200, { 'content-type': types[ext] ?? 'application/octet-stream', 'cache-control': 'no-store' }).end(body);
  } catch {
    res.writeHead(404).end('Not found');
  }
}).listen(port, () => console.log(`Flying Freehold is at http://localhost:${port} and its editors at http://localhost:${port}/editor/`));

let timer: NodeJS.Timeout | undefined;
for (const dir of ['src', 'leaderboard', 'editor', '8-bit', '16-bit', '32-bit', 'index.html']) {
  watch(join(root, dir), { recursive: dir !== 'index.html' }, () => {
    clearTimeout(timer);
    timer = setTimeout(() => listeners.forEach((l) => l.write('data: reload\n\n')), 80);
  });
}
