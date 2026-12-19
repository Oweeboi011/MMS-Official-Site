import { Link } from 'react-router-dom';
import { climbOfficersOf } from '../../data/climbDetail';
import { isTraining, toClimb } from '../../data/climbs';
import { dateLabel, entryBlocks } from '../../data/entryBlocks';
import { eventOfficers } from '../../data/eventPage';
import { eventPath } from '../../data/eventPaths';
import { rowsFromForm } from '../../data/records';
import { manilaDay } from '../../lib/manila';
import { entriesLoader, loadClimbLog } from '../../services/publicData';
import { useLoaded } from '../../services/useSiteData';

const loadCalendar = () => entriesLoader('calendar')();

function officerRoles(officers: ReturnType<typeof climbOfficersOf>, uid: string) {
  return officers.filter((o) => o.uid === uid).map((o) => o.role || 'Officer');
}

export default function TrainingAssignments({ uid }: { uid: string }) {
  const calendar = useLoaded(loadCalendar);
  const climbs = useLoaded(loadClimbLog);
  const now = new Date();
  const events = entryBlocks('/activities/calendar', calendar ?? []).flatMap((b) => b.type === 'calendar' ? b.events : []);
  const sessions = events.flatMap((e) => {
    if (!e.entryId || e.removed || (e.kind !== 'Training' && !e.course)) return [];
    const speakers = rowsFromForm(e.speakers).filter((r) => r?.uid === uid)
      .map((r) => r.topic ? `Speaker: ${r.topic}` : 'Speaker');
    const officers = eventOfficers(e);
    const roles = [...speakers, ...officerRoles([...officers.climb, ...officers.training], uid)];
    return roles.length ? [{ to: eventPath(e), title: e.title, start: e.start, dates: dateLabel(e.start, e.end), roles }] : [];
  });
  const trainingClimbs = (climbs ?? []).flatMap((doc) => {
    const climb = toClimb(doc, now);
    if (!climb?.id || !isTraining(climb)) return [];
    const roles = officerRoles(climbOfficersOf(doc.officers), uid);
    return roles.length ? [{
      to: `/climbs/${climb.id}`, title: climb.title, start: climb.start ? manilaDay(climb.start) : '', dates: climb.dates, roles,
    }] : [];
  });
  const assignments = [...sessions, ...trainingClimbs].sort((a, b) => b.start.localeCompare(a.start));
  if (!assignments.length) return null;
  return (
    <section aria-labelledby="training-assignments">
      <h2 id="training-assignments">Training assignments</h2>
      <ul className="my-climbs">
        {assignments.map(({ to, title, dates, roles }) => (
          <li key={to} className="my-climb">
            <h3><Link to={to}>{title}</Link></h3>
            <p className="my-climb-meta">
              {dates && <span className="my-climb-date">{dates}</span>}
              {[...new Set(roles)].map((role) => <span key={role} className="my-climb-chip">{role}</span>)}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
