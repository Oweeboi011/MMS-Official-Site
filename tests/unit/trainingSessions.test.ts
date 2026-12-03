import { describe, expect, it } from 'vitest';
import { sessionPageBlocks } from '../../src/frontend/data/trainingSessionPage';
import { sessionPath, sessionsBlocks, upcomingSessions } from '../../src/frontend/data/trainingSessions';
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

  it('lists sessions as a table, or says none are on the calendar yet', () => {
    expect(sessionsBlocks([ev('BLS', '2026-12-06', { detail: 'Members', details: 'Bring ID' })])).toMatchObject([{ type: 'table', rows: [['Dec 6, 2026', 'BLS', 'Members', 'Bring ID']] }]);
    expect(sessionsBlocks([])).toMatchObject([{ type: 'text' }]);
  });

  it('gives published sessions a page with course details; samples get none', () => {
    expect(sessionPath(ev('Rope work', '2026-12-06', { entryId: 'e1' }))).toBe('/training/sessions/e1');
    expect(sessionPath(ev('Sample', '2026-12-06'))).toBe('');
    const blocks = sessionPageBlocks(ev('Rope work', '2026-12-06', { details: 'Intro', activities: 'Knots', needs: 'Harness\n\nGloves ' }));
    expect(blocks.map((b) => b.title)).toEqual(['Course details.', 'What trainees will do.', 'What is expected of trainees.', 'What trainees need.']);
    expect(blocks[2]).toMatchObject({ paragraphs: ['Posted soon by the training officers.'] });
    expect(blocks[3]).toMatchObject({ type: 'checklist', items: ['Harness', 'Gloves'] });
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
