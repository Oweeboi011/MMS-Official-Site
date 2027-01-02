import { describe, expect, it } from 'vitest';
import { climbOf } from '../../src/frontend/data/calendarMerge';
import { cleanData } from '../../src/frontend/data/contentEntries';
import { entryBlocks } from '../../src/frontend/data/entryBlocks';
import { eventDraft } from '../../src/frontend/data/eventDraft';
import { eventPhotos, photosToForm } from '../../src/frontend/data/eventPhotos';

const photos = photosToForm([{ url: 'https://x.test/map.png', caption: 'Route map' }]);

describe('event photos', () => {
  it('reach the event page and the editor from a saved entry', () => {
    const data = cleanData('calendar', { date: '2027-01-08', kind: 'event', photos });
    const [calendar] = entryBlocks('/activities/calendar', [{ id: 'e1', title: 'Duty', data }]);
    const event = calendar.type === 'calendar' ? calendar.events[0] : undefined!;
    expect(eventPhotos(event.photos)).toEqual([{ url: 'https://x.test/map.png', caption: 'Route map' }]);
    expect(eventDraft(event).data.photos).toBe(photos);
  });

  it('show only https images and survive broken text', () => {
    expect(eventPhotos(JSON.stringify([{ url: 'http://x.test/a.png' }, { caption: 'No image' }]))).toEqual([]);
    expect(eventPhotos('not json')).toEqual([]);
    expect(photosToForm([])).toBe('');
  });

  it('keep an event with photos on its own page instead of the climb it announces', () => {
    const climb = { start: '2027-02-06', title: 'Mt. Apo', kind: 'Open Climb', climbId: 'c1' };
    const entry = { start: '2027-02-06', title: 'Mt. Apo', kind: 'Open Climb', entryId: 'e1' };
    expect(climbOf(entry, [climb])).toBe(climb);
    expect(climbOf({ ...entry, photos }, [climb])).toBeUndefined();
  });
});
