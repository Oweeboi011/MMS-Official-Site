import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import type { Plugin } from 'vite';
import { sitemapPlugin } from './tools/sitemap-plugin.ts';

// Backend packages live in src/backend/functions/node_modules; tests resolve them from there so vi.mock hits the copy the code loads.
const functionsEntry = fileURLToPath(new URL('./src/backend/functions/src/index.js', import.meta.url));
const backendDeps: Plugin = {
  name: 'backend-deps',
  enforce: 'pre',
  resolveId(id, importer, options) {
    if (!/^(firebase-functions|firebase-admin|@google-cloud\/)/.test(id) || importer === functionsEntry) return null;
    return this.resolve(id, functionsEntry, { ...options, skipSelf: true });
  },
};

export default defineConfig({
  base: '/', // Cloudflare Pages serves from the root
  plugins: [react(), backendDeps, sitemapPlugin()],
  server: { port: 5173, strictPort: true },
  preview: { port: 4173, strictPort: true },
  build: { sourcemap: false }, // no public source maps (security review 2026-12-15)
  test: {
    globals: true,
    setupFiles: './tests/setup.ts',
    // No Firebase in tests even when .env.local configures it: pages render sample content, no network.
    env: { VITE_FIREBASE_API_KEY: '', VITE_FIREBASE_PROJECT_ID: '' },
    coverage: { provider: 'v8', include: ['src/frontend/**/*.{ts,tsx}', 'src/backend/functions/src/**/*.js'], reporter: ['text-summary'] }, // report only, no threshold (#430)
    // One jsdom worker per core starved big machines (20 cores: 5 s findBy timeouts); 6 stays green under load.
    maxWorkers: 6,
    // jsdom only where a DOM is used (#429): unit files run in node unless they opt in with @vitest-environment jsdom.
    projects: [
      { extends: true, test: { name: 'unit', environment: 'node', include: ['tests/{unit,parity}/**/*.test.{ts,tsx,js}'] } },
      { extends: true, test: { name: 'dom', environment: 'jsdom', include: ['tests/{component,integration}/**/*.test.{ts,tsx,js}'] } },
    ],
  },
});
