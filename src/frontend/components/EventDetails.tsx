import { membershipEmail as SAMPLE_EMAIL } from '../data/content';
import { calendarFileName, eventCalendar } from '../data/calendar';
import { dateLabel } from '../data/entryBlocks';
import { downloadIcs } from '../lib/downloadIcs';
import type { CalendarEvent } from '../lib/monthGrid';
import { useSiteSettings } from '../services/useSiteData';
import Modal from './Modal';

// Details, contact and actions for one calendar activity. Contact comes from the site settings.
export default function EventDetails({ event, onClose }: { event: CalendarEvent; onClose: () => void }) {
  const { contactName, contactPhone, membershipEmail: configured } = useSiteSettings();
  const membershipEmail = configured === SAMPLE_EMAIL ? '' : configured; // never offer the placeholder address
  const subject = encodeURIComponent(`Inquiry: ${event.title} (${dateLabel(event.start, event.end)})`);
  const save = () => downloadIcs(eventCalendar(event, new Date()), calendarFileName(event.title));
  return (
    <Modal title={event.title} onClose={onClose} narrow={!event.poster}>
      {event.poster && (
        <a className="event-poster" href={event.poster} target="_blank" rel="noopener noreferrer" aria-label={`Open the poster for ${event.title} (opens in new tab)`}>
          <img src={event.poster} alt={`Poster: ${event.title}`} />
        </a>
      )}
      <dl className="event-facts">
        <dt>When</dt><dd>{dateLabel(event.start, event.end)}</dd>
        <dt>Type</dt><dd>{event.kind}</dd>
        {event.detail && <><dt>Where / who</dt><dd>{event.detail}</dd></>}
      </dl>
      {event.details && <p>{event.details}</p>}
      {(contactName || contactPhone || membershipEmail) && (
        <p className="event-contact"><strong>Contact:</strong> {[contactName, contactPhone, membershipEmail].filter(Boolean).join(' · ')}</p>
      )}
      <div className="event-actions">
        <button type="button" className="btn" onClick={save}>Add to calendar</button>
        {event.url && <a className="btn" href={event.url} target="_blank" rel="noopener noreferrer">More info</a>}
        {membershipEmail && <a className="btn" href={`mailto:${membershipEmail}?subject=${subject}`}>Email us</a>}
        {contactPhone && <a className="btn" href={`tel:${contactPhone.replace(/[^\d+]/g, '')}`}>Call</a>}
      </div>
    </Modal>
  );
}
