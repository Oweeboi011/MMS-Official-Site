// Lighthouse scores for a few pages, printed and added to the GitHub run summary. Scores only; no limits yet.
// Usage: node scripts/lighthouse.mjs <origin> <path> [<path>…]
import { execSync } from 'node:child_process';
import { appendFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const [origin, ...paths] = process.argv.slice(2);
const out = join(tmpdir(), 'lighthouse.json');
const rows = paths.map((path) => {
  execSync(`npx -y lighthouse@12 ${origin}${path} --quiet --output=json --output-path=${out} --chrome-flags=--headless=new`, { stdio: 'inherit' });
  const { categories, audits } = JSON.parse(readFileSync(out, 'utf8'));
  const score = (id) => Math.round((categories[id]?.score ?? 0) * 100);
  return [path, score('performance'), score('accessibility'), score('best-practices'), score('seo'), audits['largest-contentful-paint'].displayValue, audits['cumulative-layout-shift'].displayValue];
});
const table = [['Page', 'Performance', 'Accessibility', 'Best practices', 'SEO', 'LCP', 'CLS'], Array(7).fill('---'), ...rows].map((r) => `| ${r.join(' | ')} |`).join('\n');
console.log(table);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### Lighthouse (phone)\n\n${table}\n`);
