// @vitest-environment jsdom
import { noIndexOffProduction } from '../../src/frontend/lib/siteUrl';

afterEach(() => document.head.querySelectorAll('meta[name="robots"]').forEach((m) => m.remove()));

describe('noIndexOffProduction', () => {
  it('adds noindex on preview and apex hosts', () => {
    noIndexOffProduction('mms-preview.pages.dev');
    expect(document.head.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('noindex');
  });
  it('does nothing on the production host', () => {
    noIndexOffProduction('www.metropolitanms.org');
    expect(document.head.querySelector('meta[name="robots"]')).toBeNull();
  });
});
