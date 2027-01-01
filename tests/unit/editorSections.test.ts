import { climbsSpec } from '../../src/frontend/data/climbSchema';
import { editorSections } from '../../src/frontend/data/editorSections';
import { toForm } from '../../src/frontend/data/siteSchemas';

const titles = (v: ReturnType<typeof toForm>) => editorSections(climbsSpec, v).map((s) => s.title);
const section = (v: ReturnType<typeof toForm>, title: string) => editorSections(climbsSpec, v).find((s) => s.title === title);

describe('editorSections (Edit climb)', () => {
  it('gives every section a note and flags blank required fields', () => {
    const blank = toForm(climbsSpec);
    for (const s of editorSections(climbsSpec, blank)) if (s.title) expect(s.note).toBeTruthy();
    expect(section(blank, 'Basics')?.missing).toEqual(['Climb name (e.g. Bakun Trilogy)', 'Location (town, province)', 'Type', 'Status']);
    const filled = { ...blank, title: 'Bakun Trilogy', location: 'Bakun, Benguet', type: 'major', status: 'draft' };
    expect(section(filled, 'Basics')).toMatchObject({ missing: [], filled: 4 });
  });

  it('shows training and donation fields only when they apply', () => {
    const blank = toForm(climbsSpec);
    expect(titles(blank)).not.toContain('Training (BMCM)');
    expect(titles({ ...blank, type: 'training' })).toContain('Training (BMCM)');
    expect(section(blank, 'Outreach donation drive')?.fields).toHaveLength(1);
    expect(section({ ...blank, 'donationDrive.enabled': true }, 'Outreach donation drive')?.fields).toHaveLength(4);
  });

  it('keeps every field in exactly one section when all apply', () => {
    const all = { ...toForm(climbsSpec), type: 'training', 'trainingIntake.course': 'later', 'donationDrive.enabled': true, ...Object.fromEntries(climbsSpec.fields.filter((f) => f.kind === 'bool').map((f) => [f.key, true])) };
    expect(editorSections(climbsSpec, all).flatMap((s) => s.fields.map((f) => f.key))).toEqual(climbsSpec.fields.map((f) => f.key));
  });
});
