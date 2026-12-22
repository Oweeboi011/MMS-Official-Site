// Docs gate: relative links resolve, #anchors exist, and every doc opens with its About block.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const self = fileURLToPath(import.meta.url);
const root = resolve(dirname(self), '..');
const walk = (dir) => readdirSync(dir).flatMap((n) => {
  const p = join(dir, n);
  if (statSync(p).isDirectory()) return walk(p);
  return n.endsWith('.md') ? [p] : [];
});

// GitHub's heading slug: lower case, drop punctuation, spaces to hyphens.
export const slug = (h) => h.trim().toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, '').replace(/\s/g, '-');
const prose = (text) => text.replace(/^(```|~~~)[\s\S]*?^\1/gm, '').replace(/`[^`\n]*`/g, '');

function headingIds(text) {
  const seen = new Map();
  const ids = new Set();
  for (const [, h] of prose(text).matchAll(/^#{1,6} (.*)$/gm)) {
    const base = slug(h.replace(/\]\([^)]*\)/g, '').replace(/ #+$/, ''));
    const n = seen.get(base) ?? 0;
    ids.add(n ? `${base}-${n}` : base);
    seen.set(base, n + 1);
  }
  return ids;
}

const cache = new Map();
const anchors = (file) => cache.get(file) ?? cache.set(file, headingIds(readFileSync(file, 'utf8'))).get(file);

export function problems(file, text) {
  const out = [];
  const lines = text.split(/\r?\n/);
  const h1 = lines.findIndex((l) => l.startsWith('# '));
  const next = lines.slice(h1 + 1).find((l) => l.trim());
  if (h1 < 0 || !next?.startsWith('> - **Purpose:**')) out.push('no About block under the title');
  for (const [, target] of prose(text).matchAll(/\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)) {
    if (/^(https?:|mailto:|tel:)/.test(target)) continue;
    const [path, hash] = target.split('#');
    const dest = path ? resolve(dirname(file), decodeURI(path)) : file;
    if (!existsSync(dest)) { out.push(`broken link ${target}`); continue; }
    if (!hash || !dest.endsWith('.md')) continue;
    if (!(path ? anchors(dest) : headingIds(text)).has(decodeURI(hash).toLowerCase())) out.push(`missing anchor ${target}`);
  }
  return out;
}

if (process.argv[1] && resolve(process.argv[1]) === self) {
  const files = [...walk(join(root, 'docs')), join(root, 'README.md')].filter(existsSync);
  const bad = files.flatMap((f) => problems(f, readFileSync(f, 'utf8')).map((p) => `${relative(root, f)}: ${p}`));
  bad.forEach((b) => console.error(b));
  console.log(`docs: ${files.length} files, ${bad.length} problems`);
  process.exit(bad.length ? 1 : 0);
}
