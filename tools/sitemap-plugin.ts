import type { Plugin } from 'vite';
import { programPages } from '../src/frontend/data/programPages.ts';
import { sectionPath, sitemap, subpagePath } from '../src/frontend/data/sitemap.ts';
import { SITE_ORIGIN } from '../src/frontend/lib/siteUrl.ts';

// Public pages only: account, admin and per-climb URLs stay out.
export const publicPaths = () => [
  '/',
  ...sitemap.flatMap((s) => [sectionPath(s), ...s.pages.map((p) => subpagePath(s, p))]),
  ...programPages.map((p) => p.path),
  '/surveys', '/search', '/activities/open-climbs/guide', '/credits', '/privacy', '/help',
].filter((p, i, all) => all.indexOf(p) === i);

export const sitemapXml = () =>
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${
    publicPaths().map((p) => `  <url><loc>${SITE_ORIGIN}${p}</loc></url>`).join('\n')
  }\n</urlset>\n`;

export const sitemapPlugin = (): Plugin => ({
  name: 'sitemap-xml',
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: sitemapXml() });
  },
});
