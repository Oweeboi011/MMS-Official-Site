import { needsTable } from '../../src/frontend/data/needsTable';

describe('what trainees need, as a table', () => {
  it('groups items under their headings, names each once, and moves conditions to a note', () => {
    const text = ['Trainees should come prepared with the gear for the course.', '', 'Personal Gear', '- Backpack (30–40L or as advised)', '- Water bottle', '- Personal medication, if applicable', '**Equipment**', 'May be provided by the organizers.', '- CPR manikins', 'Other:', '- Notebook and pen'].join('\n');
    expect(needsTable(text)).toEqual({
      intro: 'Trainees should come prepared with the gear for the course. Equipment: May be provided by the organizers.',
      columns: ['Category', 'Item', 'Note'],
      rows: [['Personal Gear', 'Backpack', '30–40L or as advised'], ['', 'Water bottle', ''], ['', 'Personal medication', 'If applicable'], ['Equipment', 'CPR manikins', ''], ['Other', 'Notebook and pen', '']],
    });
  });

  it('never drops a line typed without its dash', () => {
    expect(needsTable('- Rope\nWater bottle\nHelmet')?.rows.map((r) => r[1])).toEqual(['Rope', 'Water bottle', 'Helmet']);
    expect(needsTable('Whistle\nGear\n- Rope')).toMatchObject({ rows: [['', 'Whistle'], ['Gear', 'Rope']] });
  });

  it('numbers plain lines, and leaves formatted or empty text alone', () => {
    expect(needsTable('trail food\n\nID ')).toEqual({ columns: ['No.', 'Item'], rows: [['1', 'Trail food'], ['2', 'ID']] });
    for (const t of [undefined, '', 'Water *2 L*', '[List](https://x.test)', 'Bring whatever the organizers ask you to bring.']) expect(needsTable(t)).toBeNull();
  });
});
