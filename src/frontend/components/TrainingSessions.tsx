import { manilaDay } from '../lib/manila';
import { Link } from 'react-router-dom';
import { sessionPath, sessionsBlocks, sessionWhen, upcomingSessions } from '../data/trainingSessions';
import { subpageContent } from '../data/subpages';
import { useLiveBlocks } from '../services/useSiteData';
import ContentBlocks from './ContentBlocks';

const CALENDAR = '/activities/calendar';

// The course's next sessions, read from the live calendar (its samples until officers publish events).
export default function TrainingSessions({ course }: { course: string }) {
  const blocks = useLiveBlocks(CALENDAR, subpageContent[CALENDAR]);
  if (!blocks) return null;
  const events = blocks.flatMap((b) => (b.type === 'calendar' ? b.events : []));
  const sessions = upcomingSessions(events, course, manilaDay(new Date()));
  const pages = sessions.filter(sessionPath);
  return (
    <>
      <ContentBlocks blocks={sessionsBlocks(sessions)} />
      {pages.length > 0 && (
        <section className="section" aria-labelledby="session-pages"><div className="shell">
          <h2 id="session-pages">Session details</h2>
          <ul className="plain-list">{pages.map((e) => <li key={sessionPath(e)}><Link to={sessionPath(e)}>{e.title}</Link> <small className="climb-muted">{sessionWhen(e)}</small></li>)}</ul>
        </div></section>
      )}
    </>
  );
}
