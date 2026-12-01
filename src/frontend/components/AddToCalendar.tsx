import type { ClimbDetail } from '../data/climbDetail';
import { calendarFileName, climbCalendar } from '../data/calendar';
import { downloadIcs } from '../lib/downloadIcs';

// Downloads a .ics the phone or desktop calendar opens. Hidden for climbs without a date.
export default function AddToCalendar({ climb }: { climb: ClimbDetail }) {
  const ics = climbCalendar(climb, window.location.origin, new Date());
  if (!ics) return null;
  return <p><button type="button" className="btn" onClick={() => downloadIcs(ics, calendarFileName(climb.title))}>Add to calendar</button></p>;
}
