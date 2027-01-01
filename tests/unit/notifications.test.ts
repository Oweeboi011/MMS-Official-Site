import { byDay, siteLink, toNotice } from '../../src/frontend/data/notifications';

describe('notifications', () => {
  it('maps old app links to this site', () => {
    expect(siteLink('/event/abc')).toBe('/climbs/abc');
    expect(siteLink('/my-registrations')).toBe('/account/climbs');
    expect(siteLink('/feedback/abc')).toBe('/account/climbs');
    expect(siteLink('/admin/climbs/abc')).toBe('/admin/climbs/abc');
    expect(siteLink('/account/details')).toBe('/account/details'); // gear reminders
    expect(siteLink('/admin/closeouts')).toBe('/admin/closeouts'); // post-climb reports
    expect(siteLink('/admin/payments')).toBe('/admin/registrations');
    expect(siteLink('javascript:alert(1)')).toBe('/account/climbs');
  });

  it('reads the function-written shape', () => {
    expect(toNotice('n', { title: 'T', message: 'M', link: '/event/x', read: true, createdAt: { toMillis: () => 5 } }))
      .toEqual({ id: 'n', title: 'T', message: 'M', link: '/climbs/x', read: true, createdAt: 5 });
  });
});

describe('notifications by day', () => {
  const n = (id: string, createdAt: number) => ({ id, title: id, message: '', link: '/', read: false, createdAt });
  it('groups newest first under Today, Yesterday, then the date (Manila time)', () => {
    const now = Date.parse('2026-12-22T04:00:00Z'); // noon in Manila
    const groups = byDay([n('old', Date.parse('2026-12-18T04:00:00Z')), n('today', now - 3600000), n('yday', now - 86400000), n('nodate', 0)], now);
    expect(groups.map((g) => [g.day, g.items.map((i) => i.id)])).toEqual([['Today', ['today']], ['Yesterday', ['yday']], ['Dec 18', ['old']], ['Earlier', ['nodate']]]);
  });
});
