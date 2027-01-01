import { existsSync, readFileSync } from 'node:fs';

// Reads Playwright's JSON reports: picture differences → a warning (exit 0); any other failure → exit 1.
const files = process.argv.slice(2);
const specsOf = (suite) => [...(suite.specs ?? []), ...(suite.suites ?? []).flatMap(specsOf)];
const errorsOf = (spec) => spec.tests.flatMap((t) => t.results.at(-1)?.errors ?? []).map((e) => e.message ?? '');
const isDifference = (message) => /pixels.*are different|Expected an image \d+px by \d+px, received/.test(message); // the second: only the page height changed

let differ = 0;
let broken = 0;
for (const file of files) {
  if (!existsSync(file)) { broken += 1; continue; } // the run stopped before writing its report
  const report = JSON.parse(readFileSync(file, 'utf8'));
  broken += report.errors.length;
  for (const spec of report.suites.flatMap(specsOf).filter((s) => !s.ok)) {
    const errors = errorsOf(spec);
    differ += errors.filter(isDifference).length;
    if (!errors.length || !errors.every(isDifference)) broken += 1;
  }
}
if (differ) console.log(`::warning title=Pages look different::${differ} picture(s) changed. Open the visual-differences artifact to compare before and after.`);
if (broken || !differ) {
  console.log(`::error title=Visual comparison broken::${broken} test(s) failed because a page or the site did not load.`);
  process.exitCode = 1;
}
