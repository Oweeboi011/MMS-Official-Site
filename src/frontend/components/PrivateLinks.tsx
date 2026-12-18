import type { PrivateDetails } from '../data/climbPrivate';

const meetingDay = (d: string) => (/^\d{4}-\d{2}-\d{2}$/.test(d) ? new Date(`${d}T00:00:00+08:00`).toLocaleDateString('en-PH', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'Asia/Manila' }) : d);
const plural = (n: number) => (n > 1 ? 's' : '');

// Private meetings and links (registrants of a climb, trainees of a session).
export default function PrivateLinks({ info, meeting, links }: { info: PrivateDetails; meeting: string; links: string }) {
  return (
    <>
      {info.meetings.length > 0 && (
        <>
          <h3>{meeting}{plural(info.meetings.length)}</h3>
          <ul>
            {info.meetings.map((m) => (
              <li key={`${m.date}-${m.time}`}>
                <strong>{meetingDay(m.date)}</strong>{m.time && ` · ${m.time}`}{m.location && ` · ${m.location}`}
                {m.notes && <><br /><span className="pre-line">{m.notes}</span></>}
                {m.link && <> · <a href={m.link} target="_blank" rel="noopener noreferrer">Join online</a></>}
                {m.recordingLink && <> · <a href={m.recordingLink} target="_blank" rel="noopener noreferrer">Recording</a></>}
              </li>
            ))}
          </ul>
        </>
      )}
      {info.resources.length > 0 && <><h3>{links}</h3><ul>{info.resources.map((r) => <li key={r.url}><a href={r.url} target="_blank" rel="noopener noreferrer">{r.label || r.url}</a></li>)}</ul></>}
    </>
  );
}
