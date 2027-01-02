import { filterPages, statusTiles, searchPages, siteMapPages, todoRows, stateCounts, STATE_LABEL, type PageFacts } from '../../src/frontend/data/siteMapStatus';

const empty: PageFacts = { counts: {}, settings: {}, openClimbs: 0, registrationOpen: false, writesEnabled: false };
const find = (pages: ReturnType<typeof siteMapPages>, path: string) => pages.find((p) => p.path === path);

describe('siteMapPages', () => {
  it('flags pages without real data and features that are off', () => {
    const p = siteMapPages(empty);
    expect(find(p, '/about/leadership')?.state).toBe('sample');
    expect(find(p, '/media/news')?.state).toBe('partial');
    expect(find(p, '/about/our-story')?.state).toBe('sample');
    expect(p.find((x) => x.label === 'Register for a climb')?.state).toBe('off');
    expect(find(p, '/admin/insights')?.state).toBe('live');
  });

  it('goes live when the data exists', () => {
    const p = siteMapPages({ counts: { officers: 5, announcements: 2 }, settings: { membershipEmail: 'a@b.co' }, openClimbs: 3, registrationOpen: true, writesEnabled: true });
    expect(find(p, '/about/leadership')?.state).toBe('live');
    expect(find(p, '/media/news')?.state).toBe('live');
    expect(find(p, '/activities/upcoming')?.state).toBe('live');
    expect(find(p, '/membership/join')?.state).toBe('live');
  });

  it('distinguishes preview registration intake from read-only existing-account actions', () => {
    const p = siteMapPages({ ...empty, registrationOpen: true });
    expect(find(p, '/climbs/:id/register')?.state).toBe('readonly');
    expect(find(p, '/account/climbs#pay')?.state).toBe('readonly');
    expect(find(p, '/climbs/:id/register')?.note).toMatch(/preview is read-only/);
    expect(find(p, '(email)')?.state).toBe('unverified');
    expect(find(p, '(reminders)')?.state).toBe('unverified');
    expect(STATE_LABEL[find(p, '(email)')!.state]).toBe('Not verified here');
    expect(find(p, '(email)')?.note).toMatch(/EMAILS_ENABLED/);
    expect(find(p, '(reminders)')?.note).toMatch(/REMINDERS_ENABLED/);
  });

  it('keeps existing-account actions available when new registration intake is paused', () => {
    const p = siteMapPages({ ...empty, writesEnabled: true });
    expect(find(p, '/climbs/:id/register')?.state).toBe('off');
    expect(find(p, '/account/climbs#pay')?.state).toBe('live');
  });

  it('judges program pages, mountains and sign-in by their own data', () => {
    const before = siteMapPages(empty);
    expect(find(before, '/training/amc')?.state).toBe('sample');
    expect(find(before, '/explore/mountains')?.state).toBe('sample');
    expect(find(before, '/membership/login')?.state).toBe('live');
    const after = siteMapPages({ ...empty, counts: { 'program:amc': 1, mountains: 200 } });
    expect(find(after, '/training/amc')?.state).toBe('live');
    expect(find(after, '/community/sart')?.state).toBe('sample');
    expect(find(after, '/explore/mountains')?.state).toBe('live');
  });

  it('counts every page once', () => {
    const p = siteMapPages(empty);
    const c = stateCounts(p);
    expect(c.live + c.partial + c.sample + c.off + c.readonly + c.unverified).toBe(p.length);
  });

  it('searches pages by name, path, area or what is missing', () => {
    const pages = siteMapPages(empty);
    expect(searchPages(pages, '')).toHaveLength(pages.length);
    const hit = searchPages(pages, pages[0].path);
    expect(hit.length).toBeGreaterThan(0);
    expect(hit.every((p) => [p.label, p.path, p.area, p.note].some((v) => v.toLowerCase().includes(pages[0].path.toLowerCase())))).toBe(true);
    expect(searchPages(pages, 'zzz-no-such-page')).toEqual([]);
  });
});

describe('status tiles', () => {
  const page = (path: string, state: 'live' | 'sample') => ({ path, label: path, area: 'X', state, note: '' });
  const pages = [page('/a', 'live'), page('/b', 'sample'), page('/c', 'sample')];

  it('opens on what is left to do, and each number matches the pages it opens', () => {
    expect(statusTiles(pages).map(([label, n]) => [label, n])).toEqual([['To do', '2'], ['Live', '1'], ['Sample copy', '2'], ['All pages and features', '3']]);
    for (const [label, n, , to] of statusTiles(pages)) expect(filterPages(pages, to.replace('?status=', '')), label).toHaveLength(Number(n));
  });
});

describe('todoRows', () => {
  it('lists only pages that are not live, header first', () => {
    const rows = todoRows([
      { path: '/a', label: 'A', area: 'X', state: 'live', note: '' },
      { path: '/b', label: 'B', area: 'X', state: 'sample', note: 'Needs copy', fix: '/admin/site-content' },
    ]);
    expect(rows[0][0]).toBe('Area');
    expect(rows).toHaveLength(2);
    expect(rows[1]).toEqual(['X', 'B', '/b', STATE_LABEL.sample, 'Needs copy', '/admin/site-content']);
  });
});
