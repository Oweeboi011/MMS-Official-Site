import { subpageContent } from '../../src/frontend/data/subpages';
import { topMountains } from '../../src/frontend/data/topMountains';

const blocks = subpageContent['/explore/destinations'];
const regionCards = blocks.find((b) => b.type === 'cards');
const text = JSON.stringify(blocks);

describe('destinations sample page', () => {
  it('has a card for every destination group, with its peaks', () => {
    const items = regionCards && 'items' in regionCards ? regionCards.items : [];
    expect(items.map((i) => i.title)).toEqual(['Cordillera', 'Southern Tagalog', 'Central Luzon', 'Mindoro & Romblon', 'Negros', 'Mindanao', 'International']);
    expect(items.every((i) => i.meta && i.description)).toBe(true);
  });

  it('quotes the same elevations as the Top 100 list', () => {
    const elevation = (name: string) => topMountains.find((r) => r[1].includes(name))?.[3];
    for (const [name, label] of [['Apo', 'Apo 2,954 MASL'], ['Pulag', 'Pulag 2,922 MASL'], ['Halcon', 'Halcon 2,582 MASL'], ['Guiting-Guiting', 'Guiting-Guiting 2,051 MASL'], ['Kanlaon', 'Kanlaon 2,465 MASL'], ['Talinis', 'Talinis 1,903 MASL'], ['Dulangdulang', 'Dulangdulang 2,938 MASL']]) {
      expect(text).toContain(label);
      expect(label.endsWith(elevation(name) ?? 'missing')).toBe(true);
    }
  });

  it('adds seasons, how a climb is chosen, and what to check', () => {
    expect(blocks.map((b) => b.type)).toEqual(['stats', 'cards', 'table', 'steps', 'checklist', 'text']);
  });
});
