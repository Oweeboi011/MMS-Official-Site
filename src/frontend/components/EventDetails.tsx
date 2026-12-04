import { lazy, Suspense, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { eventPath } from '../data/eventPaths';
import { membershipEmail as SAMPLE_EMAIL } from '../data/content';
import { calendarFileName, eventCalendar } from '../data/calendar';
import { dateLabel } from '../data/entryBlocks';
import { eventId } from '../data/eventRsvp';
import { downloadIcs } from '../lib/downloadIcs';
import type { CalendarEvent } from '../lib/monthGrid';
import type { EventRsvps } from '../services/useEventRsvps';
import { useSiteSettings } from '../services/useSiteData';
import { eventImage } from '../data/samplePoster';
import EventShare from './EventShare';
import Modal from './Modal';
import EventRemove from './EventRemove';
import RsvpButtons from './RsvpButtons';

const RichDoc = lazy(() => import('./RichDoc')); // officer text: bold, lists, links

const EventEditor = lazy(() => import('./EventEditor')); // the Firebase editor loads only when someone edits

const LONG_DAY = new Intl.DateTimeFormat('en-PH', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const at = (day: string) => new Date(`${day}T00:00:00Z`);
const whenLine = (e: CalendarEvent) => (e.end && e.end > e.start ? `${LONG_DAY.format(at(e.start))} – ${LONG_DAY.format(at(e.end))}` : LONG_DAY.format(at(e.start)));

const ICONS: Record<string, ReactNode> = {
  people: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0" /><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6" /></>,
  pin: <><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></>,
  tag: <><path d="M3 12V4h8l10 10-8 8L3 12z" /><circle cx="7.5" cy="8.5" r="1.5" /></>,
  phone: <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z" />,
  link: <><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" /><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" /></>,
};
function Row({ icon, children }: { icon: keyof typeof ICONS; children: ReactNode }) {
  return (
    <li>
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ICONS[icon]}</svg>
      <span>{children}</span>
    </li>
  );
}

function Cover({ event }: { event: CalendarEvent }) {
  if (!event.poster) return <div className="event-cover is-sample" aria-hidden="true"><img src={eventImage(event)} alt="" /></div>;
  return (
    <a className="event-cover has-poster" href={event.poster} target="_blank" rel="noopener noreferrer" aria-label={`Open the poster for ${event.title} (opens in new tab)`}>
      <img src={event.poster} alt={`Poster: ${event.title}`} />
    </a>
  );
}

function Contact({ event }: { event: CalendarEvent }) {
  const { contactName, contactPhone, membershipEmail: configured } = useSiteSettings();
  const email = configured === SAMPLE_EMAIL ? '' : configured; // never offer the placeholder address
  if (!contactName && !contactPhone && !email) return null;
  const subject = encodeURIComponent(`Inquiry: ${event.title} (${dateLabel(event.start, event.end)})`);
  return (
    <Row icon="phone">
      Ask {[contactName, contactPhone].filter(Boolean).join(' · ') || 'us'}
      <span className="event-contact-links">
        {email && <a href={`mailto:${email}?subject=${subject}`}>Email us</a>}
        {contactPhone && <a href={`tel:${contactPhone.replace(/[^\d+]/g, '')}`}>Call</a>}
      </span>
    </Row>
  );
}

const countLine = (going: number, interested: number) =>
  [going && `${going} going`, interested && `${interested} interested`].filter(Boolean).join(' · ') || 'Be the first to say you’re going';

type Mode = 'view' | 'edit' | 'remove';
interface Props { event: CalendarEvent; rsvps: EventRsvps | null; canEdit?: boolean; canRemove?: boolean; onClose: () => void }

// Every event has a page: a climb's, a training session's or any other event's.
function PageLink({ event }: { event: CalendarEvent }) {
  if (event.removed) return null;
  let label = 'View event page';
  if (event.climbId) label = 'View climb and sign up';
  else if (event.course) label = 'View training page';
  return <Link className="btn btn-primary" to={eventPath(event)}>{label}</Link>;
}

function EventView({ event, rsvps, canEdit, canRemove, setMode }: Omit<Props, 'onClose'> & { setMode: (m: Mode) => void }) {
  const id = eventId(event);
  const tally = rsvps?.signedIn ? rsvps.tally(id) : null;
  return (
    <div className="event-sheet">
      <p className="event-when">{whenLine(event)}</p>
      <h2 className="event-title">{event.title}</h2>
      {event.detail && <p className="event-where">{event.detail}</p>}
      <div className="event-bar">
        {rsvps && <RsvpButtons id={id} title={event.title} rsvps={rsvps} roster={event.course === 'bmcm' && !event.climbId} />}
        <div className="event-bar-actions">
          <button type="button" className="btn" onClick={() => downloadIcs(eventCalendar(event, new Date()), calendarFileName(event.title))}>Add to calendar</button>
          <EventShare event={event} />
          <PageLink event={event} />
          {canEdit && <button type="button" className="btn" onClick={() => setMode('edit')}>Edit event</button>}
          {canRemove && <button type="button" className="btn" onClick={() => setMode('remove')}>Remove event</button>}
        </div>
      </div>
      <h3 className="event-sub">Details</h3>
      <ul className="event-rows">
        {tally && <Row icon="people">{countLine(tally.going, tally.interested)}</Row>}
        <Row icon="tag">{event.kind}</Row>
        {event.detail && <Row icon="pin">{event.detail}</Row>}
        {event.url && <Row icon="link"><a href={event.url} target="_blank" rel="noopener noreferrer">More info (opens in new tab)</a></Row>}
        <Contact event={event} />
      </ul>
      {event.details && <div className="event-about"><Suspense fallback={<p>{event.details}</p>}><RichDoc text={event.details} /></Suspense></div>}
    </div>
  );
}

// A calendar activity laid out like a Facebook event: cover, date, title, answers and actions, then the details.
// Edit and Remove (admins) happen in the same window.
export default function EventDetails({ onClose, ...props }: Props) {
  const [mode, setMode] = useState<Mode>('view');
  const back = () => setMode('view');
  return (
    <Modal title={props.event.title} onClose={onClose} cover wide={mode === 'edit'}>
      <Cover event={props.event} />
      {mode === 'edit' && <Suspense fallback={<p className="event-sheet" role="status">Opening…</p>}><EventEditor event={props.event} onDone={back} /></Suspense>}
      {mode === 'remove' && <EventRemove event={props.event} onBack={back} />}
      {mode === 'view' && <EventView {...props} setMode={setMode} />}
    </Modal>
  );
}
