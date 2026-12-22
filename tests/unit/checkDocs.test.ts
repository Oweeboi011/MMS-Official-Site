import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { problems, slug } from '../../tools/check-docs.mjs';

const file = resolve('docs/README.md');
const about = '# Title\n\n> - **Purpose:** x\n';

describe('docs check', () => {
  it('passes a doc with an About block and working links', () => {
    expect(problems(file, `${about}[Guide](guides/USER-GUIDE.md) [web](https://x.org) [top](#title)`)).toEqual([]);
  });

  it('flags a missing About block, a broken link and a missing anchor', () => {
    expect(problems(file, '# Title\n\nText [x](nope.md) [y](guides/USER-GUIDE.md#no-such-heading)')).toEqual([
      'no About block under the title',
      'broken link nope.md',
      'missing anchor guides/USER-GUIDE.md#no-such-heading',
    ]);
  });

  it('ignores links inside code', () => {
    expect(problems(file, `${about}\`[x](nope.md)\`\n\`\`\`\n[y](gone.md)\n\`\`\``)).toEqual([]);
  });

  it('slugs headings like GitHub', () => {
    expect(slug('Branches & environments')).toBe('branches--environments');
  });
});
