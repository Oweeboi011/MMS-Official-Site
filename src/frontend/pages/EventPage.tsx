import { lazy, Suspense, useState } from 'react';
import { Link, Navigate, useLocation, useParams } from 'react-router-dom';
import ContentBlocks from '../components/ContentBlocks';
import Modal from '../components/Modal';
import TrailMaps from '../components/TrailMaps';
import PrintHead from '../components/PrintHead';
import PageHero from '../components/PageHero';
import ClimbNotices from '../components/ClimbNotices';
import ClimbPhotos from '../components/ClimbPhotos';
import Poster from '../components/Poster';
import EventAside from '../components/EventAside';
import { pageTrail } from '../data/breadcrumbs';
import { eventPageBlocks, eventStaff, eventTrailMaps } from '../data/eventPage';
import { eventPhotos } from '../data/eventPhotos';
import type { ContentBlock } from '../data/subpages';
import { eventId } from '../data/eventRsvp';
import { SAMPLE_SESSION_DETAILS } from '../data/sampleSessionDetails';
import { subpageContent } from '../data/subpages';
import { TRAINING_COURSES } from '../data/trainingCourses';
import { climbOf } from '../data/calendarMerge';
import { eventPath, isEventPage } from '../data/eventPaths';
import { eventWhen } from '../data/trainingSessions';
import type { CalendarEvent } from '../lib/monthGrid';
import { useClimb } from '../services/useClimb';
import { useSignedIn } from '../services/useSignedIn';
import { useClimbEvents } from '../services/useCalendarEvents';
import { useLiveBlocks } from '../services/useSiteData';

const EventEditor = lazy(() => import('../components/EventEditor'));
import { isOutreach } from '../data/memberContributions';
const TrainingParticipants = lazy(() => import('../components/TrainingParticipants'));
const RegistrantArea = lazy(() => import('../components/RegistrantArea'));
const EventTransport = lazy(() => import('../components/EventTransport')); // officers only
const TraineeArea = lazy(() => import('../components/TraineeArea'));

const CALENDAR = '/activities/calendar';
const CALENDAR_TRAIL = pageTrail('activities', 'calendar');
const HERO_IMAGE = '/images/section-training.webp';
const courseName = (key?: string) => TRAINING_COURSES.find(([k]) => k === key)?.[1] ?? '';

// Planned (sample) events borrow sample details until officers publish the real ones.
const withSample = (e: CalendarEvent): CalendarEvent => (e.entryId ? e : { ...SAMPLE_SESSION_DETAILS[e.title], ...e });

// What the linked Training record holds for registrants: updates, meeting link, resources, who's joining.
function RecordArea({ id, signedIn }: { id: string; signedIn: boolean }) {
  const record = useClimb(id);
  if (record?.type !== 'Training' || record.cancelled) return null;
  return <><ClimbNotices climb={record} />{signedIn && <Suspense fallback={null}><RegistrantArea climb={record} /><EventTransport record={record} /></Suspense>}</>;
}

const isAbout = (b: ContentBlock) => b.eyebrow === 'About';

function Event({ event: given }: { event: CalendarEvent }) {
  const event = withSample(given);
  const id = eventId(event);
  const who = useSignedIn();
  const course = courseName(event.course);
  const blocks = eventPageBlocks(event);
  const about = blocks.filter(isAbout);
  const withoutPoster = about.length ? [] : eventPageBlocks({ ...event, poster: undefined }).filter(isAbout);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <>
      <PageHero trail={course ? [...pageTrail('training'), { to: `/training/${event.course}`, label: course }] : CALENDAR_TRAIL} eyebrow={course ? `Training · ${course}` : event.kind} title={event.title} intro={eventWhen(event)} image={event.poster ?? HERO_IMAGE} />
      <main>
        <section className="section page-section climb-page">
          <div className="shell climb-layout">
            <PrintHead title={event.title} dates={eventWhen(event)} path={eventPath(event)} />
            <EventAside event={event} course={course} who={who} onEdit={() => setEditing(true)} />
            <div className="climb-main">
              {!event.entryId && <p className="climb-notice" role="note">Sample event: the organizers will post the real details.</p>}
              <div className="climb-profile">
                <ContentBlocks blocks={about} />
                <Poster src={event.poster} title={event.title} fallback={<ContentBlocks blocks={withoutPoster} />} />
                <ContentBlocks blocks={blocks.filter((b) => !isAbout(b))} />
              </div>
              <ClimbPhotos photos={eventPhotos(event.photos)} title={event.title} />
              <TrailMaps maps={eventTrailMaps(event)} title={event.detail ?? event.title} />
              {event.trainingRecordId && <RecordArea id={event.trainingRecordId} signedIn={Boolean(who.uid)} />}
              {(event.kind === 'Training' || Boolean(event.course)) && <Suspense fallback={null}><TraineeArea eventId={id} /><TrainingParticipants eventId={id} staff={eventStaff(event)} recordId={event.trainingRecordId} /></Suspense>}
              {isOutreach(event.kind) && <Suspense fallback={null}><TrainingParticipants eventId={id} outreach /></Suspense>}
            </div>
          </div>
        </section>
        {editing && (
          <Modal title={`Edit ${event.title}`} onClose={() => setEditing(false)} wide busy={busy}>
            <Suspense fallback={<p role="status">Opening…</p>}><EventEditor event={given} onDone={() => setEditing(false)} onBusyChange={setBusy} /></Suspense>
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
  const { search, hash } = useLocation();
  const blocks = useLiveBlocks(CALENDAR, subpageContent[CALENDAR]);
  const climbs = useClimbEvents();
  const event = blocks?.flatMap((b) => (b.type === 'calendar' ? b.events : [])).find((e) => !e.climbId && !e.removed && isEventPage(e, id));
  const climb = event && !search.includes('own=1') && climbOf(event, climbs);
  if (climb) return <Navigate replace to={{ pathname: eventPath(climb), search, hash }} />; // the climb's page holds the details
  // Stays mounted while a renamed event's address changes, so nothing typed on the page is lost.
  if (event) return <>{eventPath(event) !== `/events/${id}` && <Navigate replace to={{ pathname: eventPath(event), search, hash }} />}<Event key={event.entryId ?? eventPath(event)} event={event} /></>;
  const loading = blocks === undefined;
  return (
    <>
      <PageHero trail={CALENDAR_TRAIL} eyebrow="Calendar" title={loading ? 'Loading event…' : 'Event not found'} intro={loading ? '' : 'This event isn’t on the calendar. It may have been removed or the link is wrong.'} image={HERO_IMAGE} />
      <main><section className="section"><div className="shell">{!loading && <Link className="btn btn-primary" to={CALENDAR}>Calendar of activities</Link>}</div></section></main>
    </>
  );
}
