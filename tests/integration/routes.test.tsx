import { fireEvent, screen, within } from '@testing-library/react';
import { renderAt } from '../helpers';
import { announcements, openClimbs, surveys } from '../../src/frontend/data/content';
import { surveyState } from '../../src/frontend/lib/survey';
import { photoCredits } from '../../src/frontend/data/credits';
import { bmcPage, openClimbsPage, outreachPage, sartPage } from '../../src/frontend/data/pages';
import { legacyRedirects, sectionPath, sitemap, subpagePath } from '../../src/frontend/data/sitemap';

describe('Home page', () => {
  it('renders the hero headline and official logo', () => {
    const { container } = renderAt('/');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Your firstsummit starts here.');
    expect(container.querySelector('.brand-mark img')).toHaveAttribute('src', '/mms-logo.png');
  });

  it('summarizes each section: first 3 cards + link to the full section page', () => {
    const { container } = renderAt('/');
    for (const section of sitemap) {
      const el = container.querySelector(`#${section.slug}`);
      expect(el).toBeInTheDocument();
      const hrefs = [...el!.querySelectorAll('.section-grid a')].map((a) => a.getAttribute('href'));
      expect(hrefs).toEqual(section.pages.slice(0, 3).map((p) => subpagePath(section, p)));
      const seeAll = el!.querySelector('.see-all');
      if (section.pages.length > 3) expect(seeAll).toHaveAttribute('href', sectionPath(section));
      else expect(seeAll).toBeNull();
    }
  });

  it('previews upcoming open climbs and the latest announcements', () => {
    renderAt('/');
    openClimbs.slice(0, 4).forEach((c) => expect(screen.getAllByRole('heading', { name: c.title }).length).toBeGreaterThan(0));
    announcements.slice(0, 3).forEach((a) => expect(screen.getByRole('heading', { name: a.title })).toBeInTheDocument());
    expect(screen.getByRole('link', { name: /see all open climbs/i })).toHaveAttribute('href', '/activities/open-climbs');
  });

  it('puts climbs and membership before general announcements', () => {
    const { container } = renderAt('/');
    const sections = [...container.querySelectorAll('main > section')].map((section) => section.id);
    expect(sections.indexOf('activities')).toBeLessThan(sections.indexOf('training'));
    expect(sections.indexOf('training')).toBeLessThan(sections.indexOf('membership'));
    expect(sections.indexOf('membership')).toBeLessThan(sections.indexOf('announcements'));
  });

  it('does not publish unverified member or island-group counts', () => {
    renderAt('/');
    expect(screen.queryByText('12K+')).not.toBeInTheDocument();
    expect(screen.queryByText('Island groups')).not.toBeInTheDocument();
  });

  it('does not show committees that only have placeholder descriptions', () => {
    renderAt('/about/committees');
    for (const name of ['Special Projects', 'Publications', 'Team MMS', 'Search and Rescue Group', 'Photography']) {
      expect(screen.queryByRole('heading', { name })).not.toBeInTheDocument();
    }
    expect(screen.getByRole('heading', { name: 'Training Committee' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'COMELEC' })).toBeInTheDocument();
  });
});

describe('Program pages', () => {
  it.each([bmcPage, openClimbsPage, outreachPage, sartPage])('renders $path', (page) => {
    renderAt(page.path);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(page.title);
    page.sections.forEach((s) => expect(screen.getByRole('heading', { name: s.title })).toBeInTheDocument());
  });

  it('lists every open climb on /activities/open-climbs', () => {
    renderAt('/activities/open-climbs');
    openClimbs.forEach((c) => expect(screen.getByRole('heading', { name: c.title })).toBeInTheDocument());
  });

  it('explains account-based registration for open climbs', () => {
    renderAt('/activities/open-climbs');
    expect(screen.getByText(/Create a free account and register from the climb page/)).toBeInTheDocument();
    expect(screen.queryByText(/message us to reserve your slot/i)).not.toBeInTheDocument();
  });

  it('lists every announcement on /media/news', () => {
    renderAt('/media/news');
    announcements.forEach((a) => expect(screen.getByRole('heading', { name: a.title })).toBeInTheDocument());
  });

  it('lists every survey on /surveys, with a button only for open ones', () => {
    renderAt('/surveys');
    surveys.forEach((s) => expect(screen.getByRole('heading', { name: s.title })).toBeInTheDocument());
    const open = surveys.filter((s) => surveyState(s, new Date()) === 'open').length;
    expect(screen.queryAllByRole('link', { name: 'Take survey' })).toHaveLength(open);
  });

  it('searches the site from /search?q=', () => {
    const { container } = renderAt('/search?q=glossary');
    expect(screen.getByRole('searchbox', { name: 'Search the site' })).toHaveValue('glossary');
    expect(container.querySelector('.search-results a[href="/about/glossary"]')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Search the site' })).toHaveAttribute('aria-current', 'page');
  });

  it('suggests searches when nothing matches and can show every result', () => {
    renderAt('/search?q=zzqx');
    expect(screen.getByText('No results. Try another word.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Open climbs' })).toHaveAttribute('href', '/search?q=Open%20climbs');
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search the site' }), { target: { value: 'the' } });
    fireEvent.click(screen.getByRole('button', { name: /^Show all \d+ results$/ }));
    expect(screen.queryByRole('button', { name: /^Show all/ })).not.toBeInTheDocument();
    expect(screen.getByText(/^\d+ results$/)).toBeInTheDocument();
  });

  it('credits every local photo on /credits', () => {
    const { container } = renderAt('/credits');
    expect(container.querySelectorAll('.credits li')).toHaveLength(photoCredits.length);
  });
});

describe('Site structure', () => {
  it('groups the top navigation while keeping the main sections reachable', () => {
    const { container } = renderAt('/');
    const items = [...container.querySelectorAll('.desktop-links > li')].map((item) => item.querySelector('summary')?.textContent?.trim() ?? item.querySelector('a')?.textContent?.trim());
    expect(items).toEqual(['Home', 'About MMS', 'Climbs & Events', 'Training', 'Community', 'Join']);
    const menu = container.querySelector('.desktop-links details');
    expect(menu).toBeInTheDocument();
    fireEvent.click(menu!.querySelector('summary')!);
    expect(menu).toHaveAttribute('open');
    expect(menu).toHaveTextContent('Activities');
    expect(menu).toHaveTextContent('Explore');
    expect(menu!.querySelector('a[href="/explore"]')).toBeInTheDocument();
  });

  it("highlights the current page's section in the top nav", () => {
    const { container } = renderAt('/training/amc');
    expect(container.querySelector('.desktop-links a[aria-current]')).toHaveTextContent('Training');
  });

  it.each(sitemap.map((s) => [sectionPath(s), s] as const))('section page %s lists every subpage', (path, section) => {
    const { container } = renderAt(path);
    const hrefs = [...container.querySelectorAll(`#${section.slug} .section-grid a`)].map((a) => a.getAttribute('href'));
    expect(hrefs).toEqual(section.pages.map((p) => subpagePath(section, p)));
  });

  it('explains abbreviations: tooltip in text, full list on the glossary page', () => {
    const { container } = renderAt('/about/glossary');
    expect(screen.getByText('Leave No Trace', { exact: false })).toBeInTheDocument();
    expect(container.querySelectorAll('.program-card').length).toBeGreaterThanOrEqual(5);
    const home = renderAt('/');
    expect(home.container.querySelector('abbr[title="Leave No Trace"]')).toBeInTheDocument();
  });

  it.each(sitemap.flatMap((s) => s.pages.map((p) => [subpagePath(s, p), s] as const)))('renders subpage %s with breadcrumbs and content', (path, section) => {
    const { container } = renderAt(path);
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
    const crumbs = [...container.querySelectorAll('.breadcrumbs a')].map((a) => a.getAttribute('href'));
    expect(crumbs).toEqual(['/', sectionPath(section)]);
    expect(screen.queryByRole('heading', { name: 'Coming soon.' })).not.toBeInTheDocument();
    expect(container.querySelector(`.related a[href="${sectionPath(section)}"]`)).toBeInTheDocument();
  });

  it.each(Object.entries(legacyRedirects))('redirects %s to %s', (from, to) => {
    const target = renderAt(to);
    const expected = screen.getByRole('heading', { level: 1 }).textContent;
    target.unmount();
    renderAt(from);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(expected ?? '');
  });
});


describe('Unknown URLs', () => {
  it('show a not-found page with a way home and noindex, not the home page', () => {
    renderAt('/no-such-page');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Page not found');
    const main = within(screen.getByRole('main'));
    expect(main.getByRole('link', { name: /go to the home page/i })).toHaveAttribute('href', '/');
    expect(main.getByRole('link', { name: /search the site/i })).toHaveAttribute('href', '/search');
    expect(document.head.querySelector('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
  });

  it('drops noindex once the visitor leaves the not-found page', () => {
    const { unmount } = renderAt('/no-such-page');
    unmount();
    expect(document.head.querySelector('meta[name="robots"]')).toBeNull();
  });
});

describe('Page titles', () => {
  const home = document.title;
  it.each([
    ['/search', 'Find a page | MMS'],
    ['/no-such-page', 'Page not found | MMS'],
    [bmcPage.path, `${bmcPage.title} | MMS`],
  ])('%s sets the tab title', (path, title) => {
    renderAt(path);
    expect(document.title).toBe(title);
  });

  it('sets the meta description from the page intro and restores both on leaving', () => {
    const meta = document.createElement('meta');
    meta.name = 'description';
    meta.content = 'site default';
    document.head.append(meta);
    const { unmount } = renderAt('/search');
    expect(meta.content).toBe('Search climbs, courses, programs, news, and MMS terms.');
    unmount();
    expect(meta.content).toBe('site default');
    expect(document.title).toBe(home);
    meta.remove();
  });
  it('adds a canonical link for the page and removes it on leaving', () => {
    const { unmount } = renderAt('/search');
    expect(document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.href).toBe('https://www.metropolitanms.org/search');
    unmount();
    expect(document.head.querySelector('link[rel="canonical"]')).toBeNull();
  });
});
