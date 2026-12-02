import { surveyState } from '../../src/frontend/lib/survey';

const now = new Date('2026-11-05T12:00:00');

describe('surveyState', () => {
  it('is open with a real form link before the close date', () => {
    expect(surveyState({ status: 'Open', closes: 'Nov 30, 2026', formUrl: 'https://forms.gle/x' }, now)).toBe('open');
    expect(surveyState({ status: 'Open', formUrl: 'https://forms.gle/x' }, now)).toBe('open');
  });

  it('is closed by flag or once the close date has passed', () => {
    expect(surveyState({ status: 'Closed', formUrl: 'https://forms.gle/x' }, now)).toBe('closed');
    expect(surveyState({ status: 'Open', closes: 'Oct 15, 2026', formUrl: 'https://forms.gle/x' }, now)).toBe('closed');
  });

  it("is 'soon' until a form link exists", () => {
    expect(surveyState({ status: 'Open' }, now)).toBe('soon');
  });

  it('closes at the end of the Manila day, whatever the browser timezone', () => {
    const tz = process.env.TZ;
    try {
      for (const zone of ['UTC', 'America/Los_Angeles', 'Asia/Manila']) {
        process.env.TZ = zone;
        const s = { status: 'Open', closes: 'Oct 15, 2026', formUrl: 'https://forms.gle/x' };
        expect(surveyState(s, new Date('2026-10-15T15:59:00Z'))).toBe('open'); // 23:59 Manila
        expect(surveyState(s, new Date('2026-10-15T16:01:00Z'))).toBe('closed'); // 00:01 next Manila day
      }
    } finally {
      process.env.TZ = tz;
    }
  });
});
