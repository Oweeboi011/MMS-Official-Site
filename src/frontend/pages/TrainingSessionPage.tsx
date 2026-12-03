import { Link, useParams } from 'react-router-dom';
import ContentBlocks from '../components/ContentBlocks';
import PageHero from '../components/PageHero';
import RsvpButtons from '../components/RsvpButtons';
import { eventId } from '../data/eventRsvp';
import { subpageContent } from '../data/subpages';
import { TRAINING_COURSES } from '../data/trainingCourses';
import { sessionPageBlocks } from '../data/trainingSessionPage';
import { sessionWhen } from '../data/trainingSessions';
import type { CalendarEvent } from '../lib/monthGrid';
import { useEventRsvps } from '../services/useEventRsvps';
import { useLiveBlocks } from '../services/useSiteData';

const CALENDAR = '/activities/calendar';
const HERO_IMAGE = '/images/section-training.webp';
const courseName = (key?: string) => TRAINING_COURSES.find(([k]) => k === key)?.[1] ?? 'Training';

function Session({ event }: { event: CalendarEvent }) {
  const id = eventId(event);
  const rsvps = useEventRsvps([id]);
  const back = event.course ? `/training/${event.course}` : CALENDAR;
  return (
    <>
      <PageHero eyebrow={`Training · ${courseName(event.course)}`} title={event.title} intro={sessionWhen(event)} image={HERO_IMAGE} />
      <main>
        <section className="section page-section"><div className="shell">
          <RsvpButtons id={id} title={event.title} rsvps={rsvps} />
          {rsvps.error && <p role="alert">{rsvps.error}</p>}
        </div></section>
        <ContentBlocks blocks={sessionPageBlocks(event)} />
        <section className="section"><div className="shell">
          <Link className="btn" to={back}>All {courseName(event.course)} sessions</Link>
        </div></section>
      </main>
    </>
  );
}

// One training session's page (course details, what trainees do, what's expected, what they need), from its
// calendar entry: the calendar read the course page already makes, no extra query.
export default function TrainingSessionPage() {
  const { id = '' } = useParams();
  const blocks = useLiveBlocks(CALENDAR, subpageContent[CALENDAR]);
  const event = blocks?.flatMap((b) => (b.type === 'calendar' ? b.events : [])).find((e) => e.entryId === id && !e.removed);
  if (event) return <Session event={event} />;
  const loading = blocks === undefined;
  return (
    <>
      <PageHero eyebrow="Training" title={loading ? 'Loading session…' : 'Session not found'} intro={loading ? '' : 'This session isn’t on the calendar. It may have been removed or the link is wrong.'} image={HERO_IMAGE} />
      <main><section className="section"><div className="shell">{!loading && <Link className="btn btn-primary" to={CALENDAR}>Calendar of activities</Link>}</div></section></main>
    </>
  );
}
