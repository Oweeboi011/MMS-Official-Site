import { toClimbDetail } from '../../src/frontend/data/climbDetail';
import { climbSections, eventSections, withSections } from '../../src/frontend/data/facebookSections';
import { plainText } from '../../src/frontend/lib/plainText';

const labels = (s: { label: string }[]) => s.map((x) => x.label);

describe('Facebook post sections', () => {
  it('turns rich text into plain text Facebook can show', () => {
    expect(plainText('**Time**\n- **9:00 AM** – *Start*\n- See [map](https://x.test/a)\n\n\n\nEnd 2*3')).toBe('Time\n• 9:00 AM – Start\n• See map: https://x.test/a\n\nEnd 2*3');
  });

  it('offers what an open climb shows publicly, and never a training’s fees', () => {
    const doc = {
      title: 'Mt. Pulag', status: 'open', type: 'major', startDate: new Date('2099-02-06'), description: 'Sea of clouds.',
      itinerary: [{ day: 'Day 1', entries: [{ time: '5:00 AM', activity: 'Meet up' }, { time: '', activity: 'Trek' }] }, { day: 'Day 2', entries: [{ time: '6:00 AM', activity: 'Summit' }] }],
      fees: [{ label: 'Guide', amount: 500 }, { label: 'Guest fee', amount: 200, isGuestFee: true }], thingsToBring: ['Headlamp'],
    };
    const s = climbSections(toClimbDetail(doc, new Date())!);
    const text = (label: string) => s.find((x) => x.label === label)?.text;
    expect(text('Itinerary')).toBe('🗓️ ITINERARY\nDay 1\n• 5:00 AM – Meet up\n• Trek\n\nDay 2\n• 6:00 AM – Summit');
    expect(text('Fees')).toBe('💰 FEES\n• Guide: ₱500\n• Guest fee: ₱200 (Guests only)');
    expect(s.find((x) => x.label === 'What to bring')?.on).toBe(false);
    expect(labels(climbSections({ ...toClimbDetail(doc, new Date())!, over: true }))).not.toEqual(expect.arrayContaining(['Fees']));
    expect(labels(climbSections(toClimbDetail({ ...doc, type: 'training' }, new Date())!))).not.toContain('Fees');
  });

  it('lists an event’s agenda without who leads it, and skips empty sections', () => {
    const s = eventSections({ start: '2099-02-06', title: 'Orientation', kind: 'Training', details: 'First session.', agenda: JSON.stringify([{ day: 'Day 1', time: '9:00 AM', activity: 'Opening', lead: 'Juan Cruz' }]), fees: '[{"label":"Venue","amount":"100"}]' });
    expect(labels(s)).toEqual(['About', 'Agenda']);
    expect(s[1].text).toBe('🗓️ AGENDA\n• 9:00 AM – Opening');
  });

  it('names unnamed days as the climb page does', () => {
    const itinerary = [{ day: '', entries: [{ time: '5:00 AM', activity: 'Meet up' }] }, { day: '', entries: [{ time: '6:00 AM', activity: 'Summit' }] }];
    const s = climbSections(toClimbDetail({ title: 'X', status: 'open', type: 'major', startDate: new Date('2099-02-06'), itinerary }, new Date())!);
    expect(s.find((x) => x.label === 'Itinerary')?.text).toContain('Day 1\n• 5:00 AM – Meet up\n\nDay 2\n• 6:00 AM – Summit');
  });

  it('leaves out trainee text an event without a course does not show', () => {
    const e = { start: '2099-02-06', title: 'Clean-up', kind: 'Outreach', activities: 'Old', needs: 'Old', hike: true, itinerary: '[{"activity":"Old"}]' };
    expect(eventSections(e)).toEqual([]);
    expect(labels(eventSections({ ...e, kind: 'Training', course: 'bmcm' }, true))).toEqual(['Itinerary']); // recap
    expect(labels(eventSections({ ...e, kind: 'Training', course: 'bmcm' }))).toEqual(['Itinerary', 'What trainees will do', 'What to bring']);
  });

  it('puts the chosen parts after the page link, so Facebook previews the page', () => {
    expect(withSections('Title\n📅 Feb 6\n\nDetails: https://x', [{ label: 'About', text: 'ABOUT\nHi', on: true }])).toBe('Title\n📅 Feb 6\n\nDetails: https://x\n\nABOUT\nHi');
    expect(withSections('Title\n\nDetails: https://x', [])).toBe('Title\n\nDetails: https://x');
  });
});
