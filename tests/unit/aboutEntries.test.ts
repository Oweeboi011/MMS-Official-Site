import { entryBlocks, entryPageOf } from '../../src/frontend/data/entryBlocks';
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
});
