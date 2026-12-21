import { isInjectedCsp } from '../../src/frontend/lib/cspNoise';
import { isStaleChunk, reloadOnce } from '../../src/frontend/lib/staleChunk';

describe('stale page files after a deploy', () => {
  it('recognises each browser wording, not other errors', () => {
    for (const m of ['Failed to fetch dynamically imported module: https://x/assets/A.js', 'Importing a module script failed.', "'text/html' is not a valid JavaScript MIME type.", "Importing binding name 't' is not found.", 'error loading dynamically imported module']) {
      expect(isStaleChunk(m)).toBe(true);
    }
    expect(isStaleChunk("Cannot read properties of undefined (reading 'x')")).toBe(false);
  });

  it('reloads at most once a minute', () => {
    const map = new Map<string, string>();
    const store = { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => void map.set(k, v) };
    expect(reloadOnce(store, 100_000)).toBe(true);
    expect(reloadOnce(store, 130_000)).toBe(false);
    expect(reloadOnce(store, 161_000)).toBe(true);
  });
});

describe('CSP noise', () => {
  it('skips reports caused by in-app browsers and extensions', () => {
    expect(isInjectedCsp('https://connect.facebook.net/en_US/pcm.js', '')).toBe(true);
    expect(isInjectedCsp('inline', 'chrome-extension://abc/content.js')).toBe(true);
    expect(isInjectedCsp('https://fonts.gstatic.com/x.woff2', 'https://www.metropolitanms.org/assets/i.js')).toBe(false);
  });
});
