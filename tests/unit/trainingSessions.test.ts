import { describe, expect, it } from 'vitest';
import { eventOfficers, eventPageBlocks, eventStaff } from '../../src/frontend/data/eventPage';
import { SAMPLE_SESSION_DETAILS } from '../../src/frontend/data/sampleSessionDetails';
import { entryBlocks } from '../../src/frontend/data/entryBlocks';
import { eventPath, isEventPage } from '../../src/frontend/data/eventPaths';
import { completedBlock, completedSessions, seasonBlock, seasonSessions, sessionsBlocks, upcomingSessions } from '../../src/frontend/data/trainingSessions';
import { trainingPages } from '../../src/frontend/data/trainingPages';
import { PLANNED_EVENTS } from '../../src/frontend/data/plannedEvents';
import { TRAINING_COURSES } from '../../src/frontend/data/trainingCourses';
import { sitemap } from '../../src/frontend/data/sitemap';

const ev = (title: string, start: string, extra = {}) => ({ title, start, kind: 'Training', ...extra });

describe('training sessions from the calendar', () => {
  it('keeps the course’s sessions that have not ended, soonest first, and drops removed ones', () => {
    const events = [ev('Later', '2026-12-20', { course: 'amc' }), ev('Past', '2026-11-01', { course: 'amc' }), ev('Running', '2026-11-30', { end: '2026-12-03', course: 'amc' }),
      ev('Other course', '2026-12-10', { course: 'bmcm' }), ev('Removed', '2026-12-11', { course: 'amc', removed: true })];
    expect(upcomingSessions(events, 'amc', '2026-12-02').map((e) => e.title)).toEqual(['Running', 'Later']);
  });

  it('lists this year’s finished sessions, latest first, linked to their pages', () => {
    const events = [ev('Feb', '2026-02-01', { course: 'bmcm' }), ev('Mar', '2026-03-01', { course: 'bmcm' }), ev('Last year', '2025-11-01', { course: 'bmcm' }),
      ev('Running', '2026-11-30', { end: '2026-12-03', course: 'bmcm' }), ev('Gone', '2026-04-01', { course: 'bmcm', removed: true }), ev('AMC', '2026-05-01', { course: 'amc' })];
    const done = completedSessions(events, 'bmcm', '2026-12-02');
    expect(done.map((e) => e.title)).toEqual(['Mar', 'Feb']);
    expect(completedBlock(done)[0]).toMatchObject({ title: 'Completed this year (2).', links: ['/events/2026-03-01-m--mar', '/events/2026-02-01-m--feb'] });
    expect(completedBlock([])).toEqual([]);
  });

  it('lists sessions as a table linking to their pages, or says none are on the calendar yet', () => {
    expect(sessionsBlocks([ev('BLS', '2026-12-06', { detail: 'Members', details: 'Bring ID', entryId: 'e1' })]))
      .toMatchObject([{ type: 'table', columns: ['Date', 'Session', 'Venue'], rows: [['Dec 6, 2026', 'BLS', 'Members']], links: ['/events/2026-12-06-bls'] }]);
    expect(sessionsBlocks([])).toMatchObject([{ type: 'text' }]);
  });

  it('builds the season (batch) of the next session across a new year, with organization events in between', () => {
    const events = [ev('Old batch', '2026-03-01', { course: 'bmcm' }), ev('Orientation', '2026-10-17', { course: 'bmcm' }), ev('Proper', '2027-01-16', { course: 'bmcm' }),
      ev('Sportsfest', '2027-01-20', { kind: 'Organization' }), ev('Graduation', '2027-02-06', { course: 'bmcm' }), ev('Party', '2027-12-01', { kind: 'Organization' }), ev('AMC', '2027-01-05', { course: 'amc' })];
    const season = seasonSessions(events, 'bmcm', '2026-10-01');
    expect(season.map((e) => e.title)).toEqual(['Orientation', 'Proper', 'Sportsfest', 'Graduation']);
    expect(seasonBlock(season.slice(0, 1), 'BMC')).toMatchObject([{ title: 'A BMC season, week by week.', links: ['/events/2026-10-17-m--orientation'] }]);
    expect(seasonBlock([], 'BMC')).toEqual([]);
    expect(seasonSessions(events, 'bmcm', '2028-01-01').map((e) => e.title)).toEqual(['Orientation', 'Proper', 'Sportsfest', 'Graduation']); // none ahead: the last
  });

  it('has sample details for every planned BMCM session still ahead', () => {
    const ahead = PLANNED_EVENTS.filter((e) => e.course === 'bmcm' && e.start >= '2027-01-01');
    expect(ahead.filter((e) => !SAMPLE_SESSION_DETAILS[e.title]).map((e) => e.title)).toEqual([]);
  });

  it('gives every event a page: climbs theirs, others at one readable address', () => {
    expect(eventPath(ev('Rope work', '2026-12-06', { entryId: 'e1', course: 'amc' }))).toBe('/events/2026-12-06-rope-work');
    expect(eventPath(ev('Renamed', '2026-12-07', { entryId: 'e1', rosterId: '2026-12-06-rope-work' }))).toBe('/events/2026-12-06-rope-work');
    expect(eventPath(ev('Sportsfest', '2026-12-06', { kind: 'Organization' }))).toBe('/events/2026-12-06-sportsfest');
    expect(eventPath(ev('Pulag', '2026-12-06', { climbId: 'c1' }))).toBe('/climbs/c1');
    const fresh = ev('General Assembly', '2027-01-08', { entryId: 'Ab1', rosterId: '2027-01-08-event--ab1' });
    expect(eventPath(fresh)).toBe('/events/2027-01-08-general-assembly--ab1');
    for (const id of ['Ab1', '2027-01-08-event--ab1', '2027-01-08-old-title--ab1']) expect(isEventPage(fresh, id)).toBe(true);
    expect(isEventPage(fresh, '2027-01-08-general-assembly--zz9')).toBe(false);
    const blocks = eventPageBlocks(ev('Rope work', '2026-12-06', { course: 'amc', details: 'Intro', activities: 'Knots', needs: 'Harness\n\nGloves ' }));
    expect(blocks.map((b) => b.title)).toEqual(['Course details.', 'What trainees will do.', 'What is expected of trainees.', 'What trainees need.']);
    expect(blocks[2]).toMatchObject({ type: 'rich', text: 'Posted soon by the organizers.' });
    expect(blocks[3]).toMatchObject({ type: 'table', columns: ['No.', 'Item'], rows: [['1', 'Harness'], ['2', 'Gloves']] });
    const listed = ['**Gear**', '- Harness', '', 'Some may be lent.'].join(String.fromCharCode(10));
    expect(eventPageBlocks(ev('Rope work', '2026-12-06', { course: 'amc', needs: listed })).at(-1)).toMatchObject({ type: 'table', intro: 'Some may be lent.', rows: [['Gear', 'Harness']] });
    expect(eventPageBlocks(ev('Rope work', '2026-12-06', { course: 'amc', needs: 'Water *2 L*' })).at(-1)).toMatchObject({ type: 'rich' });
    expect(eventPageBlocks(ev('Sportsfest', '2026-12-06', { kind: 'Organization' })).map((b) => b.title)).toEqual(['Details.']);
  });

  it('shows the agenda and speakers when filled in, and folds the training sections', () => {
    const agenda = JSON.stringify([{ time: '08:00', activity: 'Knots', lead: 'Ana' }, { time: '', activity: '' }]);
    const speakers = JSON.stringify([{ uid: 'u1', name: 'Ana Cruz', topic: 'Knots', org: '' }, { uid: '', name: 'Ben', topic: '', org: 'Red Cross' }]);
    const blocks = eventPageBlocks(ev('Rope work', '2026-12-06', { course: 'bmcm', agenda, speakers }));
    expect(blocks.find((b) => b.title === 'Event flow.')).toMatchObject({ type: 'table', rows: [['08:00', 'Knots', 'Ana']] });
    expect(blocks.find((b) => b.type === 'people')).toMatchObject({ items: [{ role: 'Knots', name: 'Ana Cruz', note: 'MMS member' }, { role: 'Speaker', name: 'Ben', note: 'Red Cross' }] });
    expect(blocks.filter((b) => b.collapse).map((b) => b.title)).toEqual(['What trainees will do.', 'What is expected of trainees.']);
    expect(eventPageBlocks(ev('Sportsfest', '2026-12-06', { kind: 'Organization' })).map((b) => b.title)).toEqual(['Details.']);
  });

  it('keeps officers’ expenses off the public event, even ones saved there before', () => {
    const [block] = entryBlocks('/activities/calendar', [{ id: 'e1', title: 'Major', data: { date: '2027-04-03', kind: 'training', expenses: '[{"item":"Manuals","amount":"3000"}]' } }]);
    expect(JSON.stringify(block)).toContain('Major');
    expect(JSON.stringify(block)).not.toContain('Manuals');
  });

  it('names each day once in a multi-day agenda and itinerary', () => {
    const rows = JSON.stringify([{ day: 'Day 1', time: '08:00', activity: 'Lectures' }, { day: 'Day 1', time: '13:00', activity: 'Knots' }, { day: 'Day 2', time: '06:00', activity: 'Rappel' }]);
    const blocks = eventPageBlocks(ev('BMC Proper', '2027-01-16', { course: 'bmcm', hike: true, agenda: rows, itinerary: rows }));
    expect(blocks.find((b) => b.title === 'Event flow.')).toMatchObject({ columns: ['Day', 'Time', 'Activity', 'Led by'], rows: [['Day 1', '08:00', 'Lectures', ''], ['', '13:00', 'Knots', ''], ['Day 2', '06:00', 'Rappel', '']] });
    expect(blocks.find((b) => b.title === 'The plan.')).toMatchObject({ rows: [['Day 1', '08:00', 'Lectures'], ['', '13:00', 'Knots'], ['Day 2', '06:00', 'Rappel']] });
  });

  it('gives a training hike its itinerary, posted soon until filled in', () => {
    const itinerary = JSON.stringify([{ day: 'Day 1', time: '05:00', activity: 'Jump-off' }]);
    const hike = eventPageBlocks(ev('Training climb', '2026-12-06', { course: 'bmcm', hike: true, itinerary }));
    expect(hike.find((b) => b.title === 'The plan.')).toMatchObject({ type: 'table', rows: [['Day 1', '05:00', 'Jump-off']] });
    const soon = eventPageBlocks(ev('Training climb', '2026-12-06', { course: 'bmcm', hike: true }));
    expect(soon.filter((b) => b.eyebrow === 'Itinerary').map((b) => b.type)).toEqual(['rich']);
    expect(eventPageBlocks(ev('Rope work', '2026-12-06', { course: 'bmcm' })).some((b) => b.eyebrow === 'Itinerary')).toBe(false);
  });

  it('lists training officers for the side panel, not the page body', () => {
    const officers = JSON.stringify([{ role: 'Training officer', name: 'Ana Cruz', uid: 'u1' }, { name: '' }]);
    const event = ev('Rope work', '2026-12-06', { course: 'bmcm', officers });
    expect(eventOfficers(event)).toEqual({ climb: [], training: [{ role: 'Training officer', name: 'Ana Cruz', uid: 'u1' }] });
    expect(eventPageBlocks(event).some((b) => b.eyebrow === 'Officers')).toBe(false);
  });

  it('lists officers and speakers once each, with roles joined', () => {
    const event = ev('Hike', '2026-02-01', {
      officers: JSON.stringify([{ role: 'Training officer', name: 'Ana Cruz', uid: 'u1' }]),
      speakers: JSON.stringify([{ name: 'Ana Cruz', uid: 'u1', topic: 'LNT' }, { name: 'Dan', uid: '', topic: 'Knots' }, { name: 'dan', uid: '', topic: 'Ropes' }, { name: 'ana cruz', uid: '', topic: 'First aid' }]),
    });
    expect(eventStaff(event)).toEqual([{ role: 'Training officer, Speaker', name: 'Ana Cruz', uid: 'u1' }, { role: 'Speaker', name: 'Dan', uid: '' }]);
  });

  it('keeps the account when the typed name comes first, and two accounts with one name apart', () => {
    const event = ev('Hike', '2026-02-01', {
      officers: JSON.stringify([{ role: 'Training officer', name: 'Ana Cruz', uid: '' }]),
      speakers: JSON.stringify([{ name: 'Ana Cruz', uid: 'u1' }]),
    });
    expect(eventStaff(event)).toEqual([{ role: 'Speaker, Training officer', name: 'Ana Cruz', uid: 'u1' }]);
    const twins = ev('Hike', '2026-02-01', { speakers: JSON.stringify([{ name: 'Ana Cruz', uid: 'u1' }, { name: 'Ana Cruz', uid: 'u2' }]) });
    expect(eventStaff(twins)).toHaveLength(2);
  });

  it('has a program page for every training subpage but BMCM, and a calendar course for every training page', () => {
    const training = sitemap.find((s) => s.slug === 'training')!.pages.map((p) => p.slug);
    expect(trainingPages.map((p) => p.path.split('/').pop())).toEqual(training.filter((s) => s !== 'bmcm'));
    expect(TRAINING_COURSES.map(([key]) => key)).toEqual(training);
  });

  it('tags every sample training event with a known course', () => {
    const keys = TRAINING_COURSES.map(([key]) => key as string);
    const training = PLANNED_EVENTS.filter((e) => e.kind === 'Training');
    expect(training.length).toBeGreaterThan(0);
    expect(training.every((e) => e.course && keys.includes(e.course))).toBe(true);
  });
});
