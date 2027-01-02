import { siteCollections } from '../../src/frontend/data/siteSchemas';
import { climbPost, eventPost, facebookGroups, groupUrl, type PostClimb } from '../../src/frontend/data/facebookPost';

describe('Facebook group posts', () => {
  it('lists the saved groups, skips addresses that are not groups, and starts with the two MMS groups', () => {
    expect(facebookGroups([]).map((g) => [g.name, g.url])).toEqual([
      ['group 1', 'https://www.facebook.com/groups/459827210733811'], ['group 2', 'https://www.facebook.com/groups/1045118335984744'],
    ]);
    expect(facebookGroups([
      { name: 'MMS Climbs', url: 'https://www.facebook.com/groups/mms.climbs/' },
      { name: 'Fake', url: 'https://facebook.com.evil.example/groups/1' }, { name: 'Page', url: 'https://www.facebook.com/mms' },
    ])).toEqual([{ name: 'MMS Climbs', url: 'https://www.facebook.com/groups/mms.climbs' }]);
    expect(facebookGroups(null)).toEqual([]); // settings still loading
    expect(groupUrl('https://web.facebook.com/groups/12/?ref=share')).toBe('https://www.facebook.com/groups/12');
    expect(groupUrl('https://www.facebook.com/share/g/AbC/')).toBe('https://www.facebook.com/share/g/AbC');
  });

  it('refuses an address in Site settings that is not a Facebook group', () => {
    const check = siteCollections.find((c) => c.id === 'siteSettings')!.check!;
    const form = (url: string) => ({ facebookGroups: JSON.stringify([{ name: 'MMS', url }]) });
    expect(check(form('https://www.facebook.com/groups/1'))).toBeNull();
    expect(check(form('https://www.facebook.com/mms'))).toMatch(/^Facebook groups:/);
    expect(check(form(''))).toBeNull(); // an empty row never blocks the other settings
    expect(check({})).toBeNull();
  });

  it('invites guests to an open climb and keeps trainings to members', () => {
    const climb: PostClimb = { title: 'Mt. Pulag', dates: 'Feb 12–13, 2027', location: 'Benguet', type: 'Major', status: 'Open', over: false, cancelled: false };
    expect(climbPost(climb, 'https://x/climbs/p')).toBe('🏔️ Mt. Pulag\n📅 Feb 12–13, 2027\n📍 Benguet\n👥 MMS open climb, guests welcome\n📝 Register on the MMS site\n💳 Any payments are done on the site after you register\n\nDetails and registration: https://x/climbs/p');
    const training = climbPost({ ...climb, location: '', type: 'Training' as const }, 'https://x/climbs/t');
    expect(training).toContain('members only');
    expect(training).not.toContain('📍');
    expect(training).toContain('Register on the MMS site');
    expect(climbPost({ ...climb, status: 'Closed' }, 'https://x/c')).not.toMatch(/regist|payments/i);
    expect(climbPost({ ...climb, over: true, status: 'Closed' }, 'https://x/c')).toBe('🏔️ Mt. Pulag\n📅 Feb 12–13, 2027\n📍 Benguet\n✅ Completed\n\nDetails: https://x/c');
    expect(climbPost({ ...climb, dates: 'Feb 12–13', start: new Date('2024-02-12T00:00:00+08:00'), over: true, status: 'Closed' }, 'https://x/c')).toContain('📅 Feb 12–13, 2024');
    for (const off of [{ postponed: true }, { cancelled: true }, { cancelled: true, over: true }, { postponed: true, over: true }]) expect(climbPost({ ...climb, ...off }, 'https://x/c')).toBeNull();
  });

  it('says who an event is for only when the site knows', () => {
    expect(eventPost({ title: 'Session 1', course: 'bmcm' }, 'Feb 6, 2027', 'https://x/e', { past: true })).toBe('📌 Session 1\n📅 Feb 6, 2027\n✅ Completed\n\nDetails: https://x/e');
    expect(eventPost({ title: 'Session 1', detail: 'Tagaytay', course: 'bmcm' }, 'Feb 6, 2027', 'https://x/e')).toContain('👥 MMS members only');
    expect(eventPost({ title: 'Session 1', course: 'bmcm' }, 'Feb 6, 2027', 'https://x/e', { join: true })).toBe('📌 Session 1\n📅 Feb 6, 2027\n👥 MMS members only\n📝 Register on the MMS site\n💳 Any payments are done on the site after you register\n\nDetails and registration: https://x/e');
    expect(eventPost({ title: 'Tree planting' }, 'Feb 6, 2027', 'https://x/e')).toBe('📌 Tree planting\n📅 Feb 6, 2027\n\nDetails: https://x/e');
  });
});
