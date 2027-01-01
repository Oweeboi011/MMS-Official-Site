import { useSyncExternalStore } from 'react';
import { Link } from 'react-router-dom';
import { readFailures, subscribeReads } from '../services/readStatus';
import { useClimbSchedule } from '../services/useSiteData';

const slots = (n: number | undefined) => {
  if (n === undefined) return '';
  if (n <= 0) return 'Full · join the waitlist';
  return n === 1 ? '1 slot left' : `${n} slots left`;
};

// The product above the fold: the next real climb (sample rows have no id), or the calendar when none is posted.
export default function NextClimb() {
  const { upcoming, loading } = useClimbSchedule(null);
  const failed = useSyncExternalStore(subscribeReads, readFailures, () => 0) > 0;
  if (loading && failed) return null; // the page's "Try again" notice says why
  if (loading) return <p className="hero-next" role="status"><span>Open climbs</span><strong>Loading…</strong><span>{'\u00a0'}</span></p>; // holds the space: the title above must not jump
  const next = upcoming.find((c) => c.id && c.status !== 'Planned');
  if (!next) {
    return (
      <p className="hero-next">
        <span>No open climb posted yet.</span>
        <Link to="/activities/calendar">See trainings and events <span aria-hidden="true">→</span></Link>
      </p>
    );
  }
  const facts = [next.dates, next.location, next.difficulty, next.status === 'Closed' ? 'Registration closed' : slots(next.slotsLeft)].filter(Boolean);
  return (
    <Link className="hero-next" to={`/climbs/${next.id}`}>
      <span>Next open climb</span>
      <strong>{next.title}</strong>
      <span>{facts.join(' · ')}</span>
    </Link>
  );
}
