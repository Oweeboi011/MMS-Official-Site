import { publicPaths, sitemapXml } from '../../tools/sitemap-plugin';

describe('sitemap.xml', () => {
  it('lists public pages once, with absolute URLs', () => {
    const paths = publicPaths();
    expect(new Set(paths).size).toBe(paths.length);
    expect(paths).toContain('/');
    expect(paths).toContain('/about/history');
    expect(sitemapXml()).toContain('<loc>https://www.metropolitanms.org/</loc>');
  });
  it('leaves out account, admin and climb pages', () => {
    expect(publicPaths().filter((p) => /^\/(account|admin|climbs)/.test(p))).toEqual([]);
  });
});
