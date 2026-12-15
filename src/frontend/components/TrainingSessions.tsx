import { Link } from 'react-router-dom';
import { rightsFor } from '../data/contentRights';
import { manilaDay } from '../lib/manila';
import { completedBlock, completedSessions, seasonBlock, seasonSessions, sessionsBlocks, upcomingSessions } from '../data/trainingSessions';
import { subpageContent } from '../data/subpages';
import { useAccount } from '../services/useAccount';
import { useLiveBlocks } from '../services/useSiteData';
import ContentBlocks from './ContentBlocks';

const CALENDAR = '/activities/calendar';

// BMCM only, for whoever can open the tracker (TCom, ExeCom, BOT, admins; the page checks again).
function TrackerLink({ course }: { course: string }) {
  const state = useAccount();
  if (course !== 'bmcm' || state.status !== 'signedIn') return null;
  const a = state.account;
  if (!rightsFor({ role: a.role, groups: a.groups ?? [] }, 'calendar').submit) return null;
  return <section className="section page-section"><div className="shell"><Link className="btn" to="/training/trainees">View all trainees →</Link></div></section>;
}

// The course's next sessions (and, with `season`, its whole season) from the live calendar, each linking to its page.
// season: the course's name for the season table (BMC); omit for the next sessions only.
export default function TrainingSessions({ course, season }: { course: string; season?: string }) {
  const blocks = useLiveBlocks(CALENDAR, subpageContent[CALENDAR]);
  if (!blocks) return null;
  const events = blocks.flatMap((b) => (b.type === 'calendar' ? b.events : []));
  const today = manilaDay(new Date());
  return (
    <>
      <TrackerLink course={course} />
      <ContentBlocks blocks={[...sessionsBlocks(upcomingSessions(events, course, today)), ...completedBlock(completedSessions(events, course, today)), ...(season ? seasonBlock(seasonSessions(events, course, today), season) : [])]} />;
    </>
  );
}
