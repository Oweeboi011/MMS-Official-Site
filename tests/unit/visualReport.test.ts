import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const spec = (message?: string) => ({ ok: !message, tests: [{ results: [{ error: message ? { message } : undefined }] }] });
const run = (specs: unknown[], errors: unknown[] = []) => {
  const dir = mkdtempSync(join(tmpdir(), 'visual-'));
  const file = join(dir, 'report.json');
  writeFileSync(file, JSON.stringify({ suites: [{ suites: [{ specs }] }], errors }));
  const { status, stdout } = spawnSync(process.execPath, ['tools/visual-report.mjs', file], { encoding: 'utf8' });
  rmSync(dir, { recursive: true });
  return { status, stdout };
};
const changed = spec('23709 pixels (ratio 0.08 of all image pixels) are different.');

it('warns on picture differences and fails on anything else', () => {
  const look = run([changed, spec()]);
  expect(look.status).toBe(0);
  expect(look.stdout).toContain('1 picture(s) changed');
  expect(run([changed, spec('heading not visible')]).status).toBe(1);
  expect(run([], [{ message: 'server did not start' }]).status).toBe(1);
});
