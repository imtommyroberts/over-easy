/**
 * Bundles the game into one HTML file with no dependencies: double-click it, email it, host it.
 * The sprite, level and text editors get a file each.
 * Each module becomes a function that returns its exports, in dependency order. Names and layout
 * are left alone, so the output is still readable.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { dirname, join, relative } from 'node:path';
import { worded } from './page.ts';

const root = join(import.meta.dirname, '..');
let done = new Map<string, string>();
let open = new Set<string>();
let order: string[] = [];

function visit(file: string): string {
  const id = relative(join(root, 'src'), file);
  if (done.has(id)) return id;
  if (open.has(id)) throw new Error(`Import cycle through ${id}`);
  open.add(id);
  const names: string[] = [];
  const code = stripTypeScriptTypes(readFileSync(file, 'utf8'))
    .replace(/^import\s+(?:\*\s+as\s+(\w+)|\{([^}]*)\})\s+from\s+'(\.[^']+)';?/gm, (_m, star: string | undefined, list: string | undefined, from: string) => {
      const dep = JSON.stringify(visit(join(dirname(file), from)));
      if (star) return `const ${star} = $[${dep}];`;
      const parts = list!.split(',').map((s) => s.trim()).filter(Boolean).map((s) => s.replace(/\s+as\s+/, ': '));
      return parts.length ? `const { ${parts.join(', ')} } = $[${dep}];` : '';
    })
    .replace(/^export\s+\{([^}]*)\};?/gm, (_m, list: string) => {
      names.push(...list.split(',').map((s) => s.trim()).filter(Boolean));
      return '';
    })
    .replace(/^export\s+((?:async\s+)?(?:function|class|const|let)\*?\s+(\w+))/gm, (_m, decl: string, name: string) => {
      names.push(name);
      return decl;
    });
  if (/^\s*(import|export)\b/m.test(code)) throw new Error(`Unhandled import or export in ${id}`);
  // Stripping types leaves the gaps where they were; close them up.
  const tidy = code.split('\n').map((l) => l.trimEnd()).filter((l, i, a) => l || a[i - 1]).join('\n').trim();
  done.set(id, `// ${id}\n$[${JSON.stringify(id)}] = (() => {\n${tidy}\nreturn { ${[...new Set(names)].join(', ')} };\n})();\n`);
  open.delete(id);
  order.push(id);
  return id;
}

function bundle(entry: string, html: string): void {
  done = new Map();
  open = new Set();
  order = [];
  visit(join(root, entry));
  const script = `const $ = {};\n${order.map((id) => done.get(id)).join('\n')}`.replaceAll('</script', '<\\/script');
  const page = worded(readFileSync(join(root, html), 'utf8'))
    .replace(/<link rel="stylesheet" href="([^"]*)">/, (_m, css: string) => `<style>\n${readFileSync(join(root, css), 'utf8')}</style>`)
    .replace(/<script type="module" src="[^"]*"><\/script>/, () => `<script type="module">\n${script}</script>`);
  mkdirSync(dirname(join(root, 'dist', html)), { recursive: true });
  writeFileSync(join(root, 'dist', html), page);
  console.log(`dist/${html}  ${order.length} modules  ${(page.length / 1024).toFixed(0)} KB`);
}

bundle('src/main.ts', 'index.html');
bundle('src/eight.ts', '8-bit/index.html');
bundle('src/sixteen.ts', '16-bit/index.html');
bundle('src/first.ts', '32-bit/index.html');
bundle('src/editor/main.ts', 'editor/index.html');
bundle('src/editor/first.ts', 'editor/32-bit/index.html');
bundle('src/editor/sixteen.ts', 'editor/16-bit/index.html');
bundle('src/editor/levels.ts', 'editor/levels/index.html');
bundle('src/editor/text.ts', 'editor/text/index.html');
// The 8-bit sprites had a page of their own before they were the game's.
mkdirSync(join(root, 'dist/editor/8-bit'), { recursive: true });
writeFileSync(join(root, 'dist/editor/8-bit/index.html'), readFileSync(join(root, 'editor/8-bit/index.html')));
