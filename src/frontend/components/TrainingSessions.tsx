import { manilaDay } from '../lib/manila';
import { sessionsBlock, upcomingSessions } from '../data/trainingSessions';
import { subpageContent } from '../data/subpages';
import { useLiveBlocks } from '../services/useSiteData';
import ContentBlocks from './ContentBlocks';

const CALENDAR = '/activities/calendar';

// The course's next sessions, read from the live calendar (its samples until officers publish events).
export default function TrainingSessions({ course }: { course: string }) {
  const blocks = useLiveBlocks(CALENDAR, subpageContent[CALENDAR]);
  if (!blocks) return null;
  const events = blocks.flatMap((b) => (b.type === 'calendar' ? b.events : []));
  return <ContentBlocks blocks={[sessionsBlock(upcomingSessions(events, course, manilaDay(new Date())))]} />;
}
