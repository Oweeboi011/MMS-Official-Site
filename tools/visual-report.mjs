import { readFileSync } from 'node:fs';

// Reads Playwright's JSON report: picture differences → a warning (exit 0); any other failure → exit 1.
const report = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const specsOf = (suite) => [...(suite.specs ?? []), ...(suite.suites ?? []).flatMap(specsOf)];
const failed = report.suites.flatMap(specsOf).filter((spec) => !spec.ok);
const isDifference = (spec) => spec.tests.every((t) => /pixels.*are different/.test(t.results.at(-1)?.error?.message ?? ''));
const differ = failed.filter(isDifference).length;
const broken = failed.length - differ + report.errors.length;
if (differ) console.log(`::warning title=Pages look different::${differ} picture(s) changed. Open the visual-differences artifact to compare before and after.`);
if (broken || !failed.length) {
  console.log(`::error title=Visual comparison broken::${broken} page(s) did not load or the site did not start.`);
  process.exitCode = 1;
}
