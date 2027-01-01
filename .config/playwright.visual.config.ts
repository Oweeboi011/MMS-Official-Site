import { defineConfig, devices } from '@playwright/test';

// Screenshots of a build in SITE_DIST (default dist). CI takes them from the base branch first, then compares the PR.
const PORT = 4175;
export default defineConfig({
  testDir: '../tests/e2e',
  testMatch: 'visual.spec.ts',
  outputDir: '../test-results',
  snapshotPathTemplate: '../visual-base/{arg}{ext}',
  workers: 2,
  retries: process.env.CI ? 1 : 0, // vite preview drops a page load now and then
  reporter: process.env.CI ? 'github' : 'list',
  expect: { toHaveScreenshot: { maxDiffPixelRatio: 0.005 } },
  use: { ...devices['Desktop Chrome'], baseURL: `http://localhost:${PORT}` },
  webServer: { command: `npx vite preview --port ${PORT} --strictPort --outDir "${process.env.SITE_DIST ?? 'dist'}"`, cwd: '..', url: `http://localhost:${PORT}`, reuseExistingServer: false },
});
