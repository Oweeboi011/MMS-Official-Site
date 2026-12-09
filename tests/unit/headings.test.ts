import { defaultHeadings, HEADING_BLOCKS, headingsOf, pageHeading, paragraphsOf, titleLines } from '../../src/frontend/data/headings';
import { sitemap } from '../../src/frontend/data/sitemap';
import { toSettings } from '../../src/frontend/data/liveContent';

describe('headings (Site settings → Headings)', () => {
  it('keeps every default when nothing is entered', () => {
    expect(headingsOf(undefined)).toEqual(defaultHeadings);
    expect(Object.keys(defaultHeadings).sort()).toEqual([...HEADING_BLOCKS].sort());
    expect(defaultHeadings['Section: About MMS']).toMatchObject({ eyebrow: 'About MMS', title: 'Climbing together since 1994.' });
  });

  it('overrides only the parts a row fills, and ignores unknown blocks', () => {
    const h = headingsOf([{ block: 'FAQ block', title: ' Ask us. ' }, { block: 'Nope', title: 'x' }, null]);
    expect(h['FAQ block']).toEqual({ ...defaultHeadings['FAQ block'], title: 'Ask us.' });
    expect(h.Nope).toBeUndefined();
  });

  it('covers every subpage, one row each, within the rules cap of 80', () => {
    expect(new Set(HEADING_BLOCKS).size).toBe(HEADING_BLOCKS.length);
    expect(HEADING_BLOCKS.length).toBeLessThanOrEqual(80);
    const [training] = sitemap.filter((s) => s.slug === 'training');
    const bmcm = training.pages[0];
    expect(pageHeading(defaultHeadings, training, bmcm)).toEqual({ eyebrow: 'Training', title: bmcm.label, intro: bmcm.summary });
    expect(pageHeading(headingsOf([{ block: 'Page: Training › BMCM', intro: 'New.' }]), training, bmcm).intro).toBe('New.');
  });

  it('reaches the page through settings', () => {
    expect(toSettings({ headings: [{ block: 'Home: top', intro: 'Hi.' }] }).headings['Home: top'].intro).toBe('Hi.');
  });

  it('splits hero lines and intro paragraphs', () => {
    expect(titleLines('Your first / summit starts here.')).toEqual(['Your first', 'summit starts here.']);
    expect(paragraphsOf('A.\n\n B. \n\n')).toEqual(['A.', 'B.']);
  });
});
