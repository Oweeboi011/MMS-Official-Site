// Prod parity: live site must serve the same JS/CSS build as local dist/. Usage: node scripts/prod-parity.mjs [url]
import { readdir, readFile } from 'node:fs/promises';

const url = process.argv[2] ?? 'https://www.metropolitanms.org/';
const WAIT_MS = 5 * 60_000; // the edge served the old page for over 1 min on 2026-12-28
const RETRY_MS = 6000;
const BATCH = 20;
const assets = (html) => [...html.matchAll(/\/assets\/[\w.-]+\.(?:js|css)/g)].map((m) => m[0]).sort().join(' ');
const get = (path, method = 'GET') => fetch(new URL(path, url), { method, cache: 'no-store', signal: AbortSignal.timeout(10_000) });

const local = assets(await readFile('dist/index.html', 'utf8').catch(() => ''));
if (!local) {
  console.error('dist/index.html missing or has no assets. Run `npm run build` first.');
  process.exit(1);
}

// Lazy route chunks too: the page can reach the edge before them, and those routes then fail smoke.
let missing = (await readdir('dist/assets')).filter((f) => /\.(js|css)$/.test(f)).map((f) => `/assets/${f}`);
async function dropServed() {
  const still = [];
  for (let i = 0; i < missing.length; i += BATCH) {
    const batch = missing.slice(i, i + BATCH);
    const served = await Promise.all(batch.map((path) => get(path, 'HEAD').then((r) => r.ok, () => false)));
    still.push(...batch.filter((_, n) => !served[n]));
  }
  missing = still;
}

const deadline = Date.now() + WAIT_MS;
for (;;) {
  let live = '';
  try {
    const res = await get('/');
    if (res.ok) live = assets(await res.text());
  } catch {
    // transient DNS/TLS error right after deploy: retry
  }
  if (live === local) await dropServed();
  if (live === local && !missing.length) break;
  if (Date.now() >= deadline) {
    console.error(`parity FAIL ${url}\n  local: ${local}\n  live:  ${live || '(none)'}\n  assets not confirmed: ${missing.length}`);
    process.exit(1);
  }
  await new Promise((r) => setTimeout(r, RETRY_MS));
}
console.log(`ok  parity: ${url} serves local build`);
