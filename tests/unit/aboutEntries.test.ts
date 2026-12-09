import { entryBlocks, entryPageOf, withSampleEvents } from '../../src/frontend/data/entryBlocks';
import { subpageContent } from '../../src/frontend/data/subpages';
import { validateEntry } from '../../src/frontend/data/contentEntries';
import { rightsFor } from '../../src/frontend/data/contentRights';

const doc = (title: string, data: Record<string, string>) => ({ title, data });

describe('About MMS entries (mission and history)', () => {
  const docs = [
    doc('Our creed', { section: 'mission', body: 'First.\n\nSecond.' }),
    doc('1994', { section: 'history', body: 'Founded.' }),
  ];

  it('feeds both pages from one entry page', () => {
    expect(entryPageOf('/about/mission')).toBe('about');
    expect(entryPageOf('/about/history')).toBe('about');
  });

  it('shows each section on its own page as text blocks', () => {
    expect(entryBlocks('/about/mission', docs)).toEqual([{ type: 'text', eyebrow: 'Mission, values and creed', title: 'Our creed', paragraphs: ['First.', 'Second.'] }]);
    expect(entryBlocks('/about/history', docs)).toEqual([{ type: 'text', eyebrow: 'History', title: '1994', paragraphs: ['Founded.'] }]);
  });

  it('needs a section and text; only BOT, ExeCom and admins may publish it', () => {
    expect(validateEntry('about', 'Creed', { section: 'mission' })).toBe('Text is required.');
    expect(rightsFor({ role: 'member', groups: ['execom'] }, 'about')).toEqual({ submit: true, publish: true });
    expect(rightsFor({ role: 'member', groups: ['tcom'] }, 'about')).toEqual({ submit: false, publish: false });
  });

  it('labels the first live block with the newest publish date, on Manila time', () => {
    const doc = (title: string, iso: string) => ({ page: 'calendar', status: 'published', title, data: { date: '2026-12-20', kind: 'event' }, updatedAt: new Date(iso) });
    const [first, ...rest] = entryBlocks('/activities/calendar', [doc('A', '2026-11-30T10:00:00Z'), doc('B', '2026-12-02T17:00:00Z')]);
    expect(first.updated).toBe('Updated Dec 3, 2026'); // 01:00 Manila on Dec 3
    expect(rest.every((b) => !b.updated)).toBe(true);
    expect(withSampleEvents([first], subpageContent['/activities/calendar'])[0]).toMatchObject({ updated: 'Updated Dec 3, 2026' });
  });

  it('dates each page only from the entries it shows', () => {
    const at = (iso: string) => new Date(iso);
    const docs = [
      { page: 'about', status: 'published', title: 'Mission', data: { section: 'mission', body: 'M' }, updatedAt: at('2026-11-01T02:00:00Z') },
      { page: 'about', status: 'published', title: 'History', data: { section: 'history', body: 'H' }, updatedAt: at('2026-12-02T02:00:00Z') },
    ];
    expect(entryBlocks('/about/mission', docs)[0]?.updated).toBe('Updated Nov 1, 2026');
  });
});

describe('Entries for the formerly hardcoded pages', () => {
  it('sends story, members, conservation and volunteer sections to their own pages', () => {
    const docs = [doc('Founding', { section: 'story', body: 'S' }), doc('Trees', { section: 'conservation', body: 'C' }), doc('Help out', { section: 'volunteer', body: 'V' }), doc('Team MMS', { section: 'members', body: 'M' })];
    expect(entryBlocks('/about/our-story', docs)).toEqual([{ type: 'text', eyebrow: 'Our Story', title: 'Founding', paragraphs: ['S'] }]);
    expect(entryBlocks('/community/conservation', docs)).toEqual([{ type: 'text', eyebrow: 'Conservation', title: 'Trees', paragraphs: ['C'] }]);
    expect(entryBlocks('/community/members', docs)).toEqual([{ type: 'text', eyebrow: 'Members', title: 'Team MMS', paragraphs: ['M'] }]);
    expect(entryBlocks('/community/volunteer', docs)).toEqual([{ type: 'text', eyebrow: 'Volunteer', title: 'Help out', paragraphs: ['V'] }]);
  });

  it('lists archive items apart from other media', () => {
    const docs = [doc('Constitution', { kind: 'archive', url: 'https://x.org/c', details: '1994' }), doc('Recap', { kind: 'video', url: 'https://x.org/v' })];
    expect(entryBlocks('/media/archives', docs)).toEqual([{ type: 'cards', eyebrow: 'Archives', title: 'From the vault.', items: [{ title: 'Constitution', description: '1994', href: 'https://x.org/c', linkLabel: 'Open' }] }]);
  });

  it('shows special calendar events as dated cards, oldest first, without removed ones', () => {
    const docs = [
      doc('Party', { date: '2026-12-12', kind: 'special', place: 'Manila' }),
      doc('Anniversary', { date: '2026-03-16', kind: 'special', url: 'javascript:x' }),
      doc('Gone', { date: '2026-05-01', kind: 'special', removed: '1' }),
      doc('Climb', { date: '2026-04-01', kind: 'climb' }),
    ];
    const [block] = entryBlocks('/activities/special-events', docs);
    expect(block).toMatchObject({ type: 'cards', items: [{ tag: 'Mar 16', title: 'Anniversary', href: undefined }, { tag: 'Dec 12', title: 'Party', meta: 'Manila' }] });
  });
});
