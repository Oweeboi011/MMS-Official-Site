import { heroMeta, journey, joinSteps, stats, tickerItems } from '../../src/frontend/data/content';
import { toSettings } from '../../src/frontend/data/liveContent';
import { siteCollections } from '../../src/frontend/data/siteSchemas';

describe('home page lists in the site settings', () => {
  it('uses the sample lists when the settings document has none', () => {
    const s = toSettings({ motto: 'Hi' });
    expect(s.stats).toEqual(stats);
    expect(s.heroMeta).toEqual(heroMeta);
    expect(s.tickerItems).toEqual(tickerItems);
    expect(s.joinSteps).toEqual(joinSteps);
    expect(s.journey).toEqual(journey);
  });

  it('shows what officers entered instead, never mixed with the sample', () => {
    const s = toSettings({
      stats: [{ value: '31', label: 'Years' }, { value: '', label: 'No number' }],
      tickerItems: ['Climb together', '  '],
      journey: [{ tag: '01', title: 'Train', description: 'Learn.' }, { tag: '02', title: '', description: 'Skipped (no title)' }],
    });
    expect(s.stats).toEqual([{ value: '31', label: 'Years' }]);
    expect(s.tickerItems).toEqual(['Climb together']);
    expect(s.journey).toEqual([{ tag: '01', title: 'Train', description: 'Learn.' }]);
    expect(s.joinSteps).toEqual(joinSteps); // untouched lists keep the sample
  });

  it('can be edited from the admin Site settings form', () => {
    const settings = siteCollections.find((c) => c.id === 'siteSettings');
    const keys = settings?.fields.map((f) => f.key) ?? [];
    for (const key of ['stats', 'heroMeta', 'tickerItems', 'joinSteps', 'journey']) expect(keys).toContain(key);
  });
});
