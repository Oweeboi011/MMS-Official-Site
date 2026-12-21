import { manilaStamp } from '../../src/frontend/lib/manila';

describe('manilaStamp', () => {
  it('shows a record time in Manila whatever the viewer time zone', () => {
    expect(manilaStamp(Date.parse('2026-12-31T16:30:00Z'))).toMatch(/Jan 1, 2027.*12:30/);
  });

  it('falls back when the record has no time', () => {
    expect(manilaStamp(0)).toBe('');
    expect(manilaStamp(0, 'not yet')).toBe('not yet');
  });
});
