import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const spec = (...messages: string[]) => ({ ok: !messages.length, tests: [{ results: [{ errors: messages.map((message) => ({ message })) }] }] });
const run = (specs: unknown[], errors: unknown[] = []) => {
  const dir = mkdtempSync(join(tmpdir(), 'visual-'));
  const file = join(dir, 'report.json');
  writeFileSync(file, JSON.stringify({ suites: [{ suites: [{ specs }] }], errors }));
  const { status, stdout } = spawnSync(process.execPath, ['tools/visual-report.mjs', file], { encoding: 'utf8' });
  rmSync(dir, { recursive: true });
  return { status, stdout };
};
const DIFF = '23709 pixels (ratio 0.08 of all image pixels) are different.';
const changed = spec(DIFF);

it('warns on picture differences and fails on anything else', () => {
  const look = run([changed, spec()]);
  expect(look.status).toBe(0);
  expect(look.stdout).toContain('1 picture(s) changed');
  expect(run([spec('Expected an image 390px by 1569px, received 390px by 1573px.')]).status).toBe(0);
  expect(run([changed, spec('heading not visible')]).status).toBe(1);
  expect(run([spec(DIFF, 'heading not visible')]).status).toBe(1); // both on one page set
  expect(spawnSync(process.execPath, ['tools/visual-report.mjs', 'no-such-report.json']).status).toBe(1);
  expect(run([], [{ message: 'server did not start' }]).status).toBe(1);
});
