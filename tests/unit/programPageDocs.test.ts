import { applyProgramPage } from '../../src/frontend/data/liveContent';
import { bmcPage } from '../../src/frontend/data/pages';
import { programPages } from '../../src/frontend/data/programPages';
import { siteCollections } from '../../src/frontend/data/siteSchemas';

describe('program pages from Firestore', () => {
  it('keeps the sample page when nothing was entered', () => {
    expect(applyProgramPage(bmcPage, undefined)).toBe(bmcPage);
    expect(applyProgramPage(bmcPage, { slug: 'bmcm' })).toEqual(bmcPage);
  });

  it('applies only the parts that were entered', () => {
    const page = applyProgramPage(bmcPage, {
      slug: 'bmcm',
      intro: 'New intro.',
      facts: [{ value: '5', label: 'Months' }],
      ctaTitle: 'Apply now',
    });
    expect(page.intro).toBe('New intro.');
    expect(page.facts).toEqual([{ value: '5', label: 'Months' }]);
    expect(page.cta.title).toBe('Apply now');
    expect(page.cta.text).toBe(bmcPage.cta.text);
    expect(page.cta.href).toBe(bmcPage.cta.href);
    expect(page.sections).toEqual(bmcPage.sections);
  });

  it('replaces all sections with the entered ones, skipping empty ones', () => {
    const page = applyProgramPage(bmcPage, {
      slug: 'bmcm',
      sections: [
        { section: 'Modules', items: [{ title: 'First aid', description: 'Wilderness basics.' }, { title: '', description: 'no title' }] },
        { section: 'Empty', items: [] },
      ],
      checklist: ['Bring water', ' '],
      checklistTitle: 'Bring',
    });
    expect(page.sections).toEqual([{ eyebrow: '', title: 'Modules', variant: 'cards', items: [{ title: 'First aid', description: 'Wilderness basics.' }] }]);
    expect(page.checklist).toEqual({ title: 'Bring', items: ['Bring water'] });
  });

  it('has an admin form with the page picker and the editable parts', () => {
    const spec = siteCollections.find((c) => c.id === 'programPages');
    expect(spec?.fields.map((f) => f.key)).toEqual(['slug', 'intro', 'facts', 'sections', 'checklistTitle', 'checklist', 'ctaTitle', 'ctaText', 'ctaLabel']);
    expect([...(spec?.fields[0].options ?? [])].sort()).toEqual(programPages.map((p) => p.path.split('/').pop()).sort()); // every program page is editable
  });
});
