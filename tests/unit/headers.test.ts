import { readFileSync } from 'node:fs';

const NL = String.fromCharCode(10);

describe('security headers', () => {
  const headers = readFileSync('public/_headers', 'utf8').replaceAll(String.fromCharCode(13), '');
  const cspLine = headers.split(NL).find((l) => l.trim().startsWith('Content-Security-Policy:')) ?? '';

  it('enforces the CSP (not report-only) with no inline scripts', () => {
    const scripts = cspLine.split(';').find((d) => d.trim().startsWith('script-src')) ?? '';
    expect(headers).not.toContain('Report-Only');
    expect(scripts).toContain("'self'");
    expect(scripts).not.toContain("'unsafe-inline'");
    expect(cspLine).toContain("object-src 'none'");
  });

  it('allows no inline styles, and lets videos load from https links', () => {
    const styles = cspLine.split(';').find((d) => d.trim().startsWith('style-src')) ?? '';
    expect(styles).not.toContain("'unsafe-inline'");
    expect(cspLine).toContain("media-src 'self' https:");
  });

  it('sets HSTS and explicit cache rules for HTML, manifest and icons', () => {
    expect(headers).toMatch(/Strict-Transport-Security: max-age=\d{7,}/);
    for (const path of ['/', '/index.html', '/manifest.webmanifest', '/icons/*']) {
      expect(headers).toContain(NL + path + NL + '  Cache-Control:');
    }
  });
});
