import { defineConfig } from '@playwright/test';
import { resolve } from 'node:path';
import signedIn from './playwright.signedin.config';

// The signed-in pictures: the site in SITE_ROOT (default: this one) on the emulators. VISUAL_BASE=1 takes the pictures
// to compare with (emulators:exec can't pass --update-snapshots on).
const server = Array.isArray(signedIn.webServer) ? signedIn.webServer[0] : signedIn.webServer;
export default defineConfig({
  ...signedIn,
  testMatch: 'visual-signedin.spec.ts',
  outputDir: '../test-results-signedin',
  snapshotPathTemplate: '../visual-base/signedin/{arg}{ext}',
  updateSnapshots: process.env.VISUAL_BASE ? 'all' : 'none',
  // No report for the base pictures: a leftover one would hide a comparison that never ran.
  reporter: process.env.CI && !process.env.VISUAL_BASE ? [['github'], ['json', { outputFile: resolve('visual-report-signedin.json') }]] : 'list',
  expect: { toHaveScreenshot: { maxDiffPixelRatio: 0.005 } },
  webServer: { ...server!, cwd: resolve(process.env.SITE_ROOT ?? '.') },
});
