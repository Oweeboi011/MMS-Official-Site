import { planGearImport } from '../../src/frontend/data/gearImport';
import { csvRows } from '../../src/frontend/lib/csv';
import { parseCsv } from '../../src/frontend/lib/csvParse';

describe('parseCsv', () => {
  it('reads quotes, commas and line breaks in cells, a BOM and blank lines', () => {
    expect(parseCsv('\uFEFFa,b\r\n"x, ""y""","1\n2"\r\n\r\n,\n"",z\n')).toEqual([['a', 'b'], ['x, "y"', '1\n2'], ['', 'z']]);
  });
  it('reads back what the site exports', () => {
    const rows = [['-5 °C bag', 'Tent "4p"'], ['', 'ñ, é']];
    expect(parseCsv(csvRows(rows))).toEqual(rows);
  });
  it('refuses an unclosed quote instead of swallowing the rest', () => {
    expect(() => parseCsv('a\n"b\nc')).toThrow(/not closed/);
  });
});

describe('planGearImport', () => {
  const plan = (text: string, listed: string[] = []) => planGearImport(text, listed);
  it('adds new gear, leaves listed gear alone and names columns it skips', () => {
    expect(plan('Gear,Owned,Category,Stored at,Tags\nTent,1,Tents,HQ,T-01').add[0]).toMatchObject({ category: 'Tents', location: 'HQ', tags: 'T-01' });
    const p = plan('Gear,Owned,Held by,Notes\nTent 4p,3,Ana (2),Green\nrope  50 m,2,,', ['Rope 50 m']);
    expect(p.problems).toEqual([]);
    expect(p.add).toMatchObject([{ name: 'Tent 4p', total: '3', notes: 'Green' }]);
    expect(p).toMatchObject({ skipped: ['rope  50 m'], ignored: ['Held by'] });
  });
  it('reports every bad row: no count, a bad count, no name, a repeat', () => {
    const p = plan('Gear,Total owned\nTent,\nRope,two\n,4\nRadio,1\nradio,2');
    expect(p.problems).toHaveLength(4);
    expect(p.problems[0]).toMatch(/^Item 1, Tent: /);
    expect(p.problems[3]).toMatch(/radio: is in the file twice/);
  });
  it.each([['Gear\nTent', /headings/], ['Gear,Owned,Total\nTent,1,1', /same meaning/], ['Gear,Owned\n', /No gear/], ['Gear,Owned\nTi\uFFFDa,1', /UTF-8/]])('stops on a file it cannot use (%j)', (text, problem) => {
    expect(plan(text)).toMatchObject({ add: [], problems: [expect.stringMatching(problem)] });
  });
  it('stops before the list outgrows what the page shows', () => {
    expect(plan('Gear,Owned\nTent,1', Array.from({ length: 200 }, (_, i) => `G${i}`)).problems[0]).toMatch(/holds 200/);
  });
});
