import { describe, expect, it } from 'vitest';
import { eventPageBlocks } from '../../src/frontend/data/eventPage';
import { eventPath, seasonBlock, seasonSessions, sessionsBlocks, upcomingSessions } from '../../src/frontend/data/trainingSessions';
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

  it('lists sessions as a table linking to their pages, or says none are on the calendar yet', () => {
    expect(sessionsBlocks([ev('BLS', '2026-12-06', { detail: 'Members', details: 'Bring ID', entryId: 'e1' })]))
      .toMatchObject([{ type: 'table', rows: [['Dec 6, 2026', 'BLS', 'Members', 'Bring ID']], links: ['/events/e1'] }]);
    expect(sessionsBlocks([])).toMatchObject([{ type: 'text' }]);
  });

  it('builds the season from the year of the next session, past ones included', () => {
    const events = [ev('Old', '2026-03-01', { course: 'bmcm' }), ev('Orientation', '2027-01-03', { course: 'bmcm' }), ev('Done', '2027-01-02', { course: 'bmcm' }), ev('AMC', '2027-01-05', { course: 'amc' })];
    const season = seasonSessions(events, 'bmcm', '2027-01-03');
    expect(season.map((e) => e.title)).toEqual(['Done', 'Orientation']);
    expect(seasonBlock(season)).toMatchObject([{ title: 'A BMC season, week by week.', links: ['/events/2027-01-02-m--done', '/events/2027-01-03-m--orientation'] }]);
    expect(seasonBlock([])).toEqual([]);
  });

  it('gives every event a page: climbs theirs, published by entry id, planned samples by event id', () => {
    expect(eventPath(ev('Rope work', '2026-12-06', { entryId: 'e1', course: 'amc' }))).toBe('/events/e1');
    expect(eventPath(ev('Sportsfest', '2026-12-06', { kind: 'Organization' }))).toBe('/events/2026-12-06-sportsfest');
    expect(eventPath(ev('Pulag', '2026-12-06', { climbId: 'c1' }))).toBe('/climbs/c1');
    const blocks = eventPageBlocks(ev('Rope work', '2026-12-06', { course: 'amc', details: 'Intro', activities: 'Knots', needs: 'Harness\n\nGloves ' }));
    expect(blocks.map((b) => b.title)).toEqual(['Course details.', 'What trainees will do.', 'What is expected of trainees.', 'What trainees need.']);
    expect(blocks[2]).toMatchObject({ paragraphs: ['Posted soon by the organizers.'] });
    expect(blocks[3]).toMatchObject({ type: 'checklist', items: ['Harness', 'Gloves'] });
    expect(eventPageBlocks(ev('Sportsfest', '2026-12-06', { kind: 'Organization' })).map((b) => b.title)).toEqual(['Details.']);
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
