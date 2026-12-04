import { lazy, Suspense, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import ContentBlocks from '../components/ContentBlocks';
import Modal from '../components/Modal';
import PageHero from '../components/PageHero';
import EventAside from '../components/EventAside';
import { eventPageBlocks } from '../data/eventPage';
import { eventId } from '../data/eventRsvp';
import { SAMPLE_SESSION_DETAILS } from '../data/sampleSessionDetails';
import { subpageContent } from '../data/subpages';
import { TRAINING_COURSES } from '../data/trainingCourses';
import { eventKey } from '../data/eventPaths';
import { eventWhen } from '../data/trainingSessions';
import type { CalendarEvent } from '../lib/monthGrid';
import { useEventRsvps } from '../services/useEventRsvps';
import { useLiveBlocks } from '../services/useSiteData';

const EventEditor = lazy(() => import('../components/EventEditor'));
const TrainingParticipants = lazy(() => import('../components/TrainingParticipants'));

const CALENDAR = '/activities/calendar';
const HERO_IMAGE = '/images/section-training.webp';
const courseName = (key?: string) => TRAINING_COURSES.find(([k]) => k === key)?.[1] ?? '';

// Planned (sample) events borrow sample details until officers publish the real ones.
const withSample = (e: CalendarEvent): CalendarEvent => (e.entryId ? e : { ...SAMPLE_SESSION_DETAILS[e.title], ...e });

function Event({ event: given }: { event: CalendarEvent }) {
  const event = withSample(given);
  const id = eventId(event);
  const rsvps = useEventRsvps([id]);
  const course = courseName(event.course);
  const [editing, setEditing] = useState(false);
  return (
    <>
      <PageHero eyebrow={course ? `Training · ${course}` : event.kind} title={event.title} intro={eventWhen(event)} image={event.poster ?? HERO_IMAGE} />
      <main>
        <section className="section page-section climb-page">
          <div className="shell climb-layout">
            <EventAside event={event} id={id} course={course} rsvps={rsvps} onEdit={() => setEditing(true)} />
            <div className="climb-main">
              {!event.entryId && <p className="climb-notice" role="note">Sample event: the organizers will post the real details.</p>}
              <div className="climb-profile"><ContentBlocks blocks={eventPageBlocks(event)} /></div>
              {event.course === 'bmcm' && <Suspense fallback={null}><TrainingParticipants eventId={id} version={rsvps.tally(id).mine ?? ''} /></Suspense>}
            </div>
          </div>
        </section>
        {editing && (
          <Modal title={`Edit ${event.title}`} onClose={() => setEditing(false)} wide>
            <Suspense fallback={<p role="status">Opening…</p>}><EventEditor event={given} onDone={() => setEditing(false)} /></Suspense>
          </Modal>
        )}
      </main>
    </>
  );
}

// One calendar event's page (training sessions add course details, what trainees do, expectations and needs), from
// the calendar read the other pages already make: no extra query.
export default function EventPage() {
  const { id = '' } = useParams();
  const blocks = useLiveBlocks(CALENDAR, subpageContent[CALENDAR]);
  const event = blocks?.flatMap((b) => (b.type === 'calendar' ? b.events : [])).find((e) => !e.climbId && !e.removed && (eventKey(e) === id || eventId(e) === id)); // old sample links keep working
  if (event) return <Event event={event} />;
  const loading = blocks === undefined;
  return (
    <>
      <PageHero eyebrow="Calendar" title={loading ? 'Loading event…' : 'Event not found'} intro={loading ? '' : 'This event isn’t on the calendar. It may have been removed or the link is wrong.'} image={HERO_IMAGE} />
      <main><section className="section"><div className="shell">{!loading && <Link className="btn btn-primary" to={CALENDAR}>Calendar of activities</Link>}</div></section></main>
    </>
  );
}
