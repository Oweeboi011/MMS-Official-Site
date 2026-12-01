import { readFileSync } from 'node:fs';

describe('security headers', () => {
  const headers = readFileSync('public/_headers', 'utf8').replaceAll(String.fromCharCode(13), '');
  it('enforces the CSP (not report-only) with no inline scripts', () => {
    const csp = headers.split('\n').find((l) => l.trim().startsWith('Content-Security-Policy:')) ?? '';
    const scripts = csp.split(';').find((d) => d.trim().startsWith('script-src')) ?? '';
    expect(headers).not.toContain('Report-Only');
    expect(scripts).toContain("'self'");
    expect(scripts).not.toContain("'unsafe-inline'");
    expect(csp).toContain("object-src 'none'");
  });
  it('sets HSTS and explicit cache rules for HTML, manifest and icons', () => {
    expect(headers).toMatch(/Strict-Transport-Security: max-age=\d{7,}/);
    for (const path of ['/', '/index.html', '/manifest.webmanifest', '/icons/*']) expect(headers).toContain(`
${path}
  Cache-Control:`);
  });
});
