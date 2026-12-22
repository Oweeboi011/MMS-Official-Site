import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import type { ScheduleClimb } from '../data/climbs';
import { CLIMB_FIRST } from '../data/joinLinks';
import { manilaYear } from '../lib/manila';
import { useClimbSchedule, useHeading } from '../services/useSiteData';
import Skeleton from './Skeleton';

const FIRST_YEAR = 1994; // MMS founded
const DONE_SHOWN = 3; // the rest of this year's finished climbs open on request
const SCHEDULE_PATH = '/activities/open-climbs';

interface Props {
  // Show only the next N climbs (home page preview); omit for the full schedule.
  limit?: number;
}

const FEW_SLOTS = 3;
// No open climb posted: point to the calendar (trainings, events) instead of a dead end.
const NO_UPCOMING = <>No upcoming climbs posted yet. <Link to="/activities/calendar">See the calendar</Link> for trainings and events.</>;

function slotsText(n: number): string {
  if (n <= 0) return 'Full · waitlist';
  if (n === 1) return 'Only 1 slot left';
  return n <= FEW_SLOTS ? `Only ${n} slots left` : `${n} slots left`;
}

// Climb types present, in first-seen order: the filter chips (only worth showing for two or more).
const climbTypes = (climbs: ScheduleClimb[]) => [...new Set(climbs.map((c) => c.type).filter(Boolean))];

function TypeFilter({ climbs, type, onType }: { climbs: ScheduleClimb[]; type: string; onType: (t: string) => void }) {
  const types = climbTypes(climbs);
  if (types.length < 2) return null;
  return (
    <nav className="admin-tabs" aria-label="Filter climbs by type">
      {['', ...types].map((t) => (
        <button key={t || 'all'} type="button" className={`chip${t === type ? ' is-active' : ''}`} aria-pressed={t === type} onClick={() => onType(t)}>
          {t || 'All'} ({t ? climbs.filter((c) => c.type === t).length : climbs.length})
        </button>
      ))}
    </nav>
  );
}

// A climb page, or the calendar event of a climb only announced so far.
function href(c: ScheduleClimb): string {
  if (c.id) return `/climbs/${c.id}`;
  return c.eventId ? `/events/${c.eventId}` : '';
}

function Tags({ climb }: { climb: ScheduleClimb }) {
  return (
    <div className="event-tags">
      <span className={`event-tag type-${climb.type.toLowerCase()}`}>{climb.type}</span>
      {climb.postponed && <span className="event-tag closed">Postponed</span>}
      {!climb.over && climb.status === 'Closed' && <span className="event-tag closed">Closed</span>}
      {climb.status === 'Planned' && <span className="event-tag closed">{climb.eventId ? 'Announced' : 'Dates to follow'}</span>}
      {!climb.over && climb.status === 'Open' && climb.slotsLeft !== undefined && <span className="event-tag">{slotsText(climb.slotsLeft)}</span>}
    </div>
  );
}

function ClimbRow({ climb }: { climb: ScheduleClimb }) {
  const difficulty = climb.rating ? `${climb.difficulty} (${climb.rating})` : climb.difficulty;
  return (
    <div className="event">
      <div className="event-date"><strong>{climb.day}</strong><span>{climb.month}</span></div>
      <div>
        <Tags climb={climb} />
        <h3>{href(climb) ? <Link to={href(climb)}>{climb.title}</Link> : climb.title}</h3>
        {/* Completed cards: date + trail class only (owner decision 2026-11-09, #191). */}
        <p>{(climb.over ? [climb.dates, difficulty] : [climb.dates, climb.location, difficulty, climb.elevation, climb.distance]).filter(Boolean).join(' · ')}</p>
      </div>
      {href(climb) && <span className="event-arrow" aria-hidden="true">→</span>}
    </div>
  );
}

// Sample rows have no id: nothing to open until officers post real climbs.
function SampleNote({ climbs }: { climbs: ScheduleClimb[] }) {
  if (!climbs.some((c) => !c.id && !c.eventId)) return null;
  return <p className="event-empty">These are sample entries. Real climbs appear here, with their own pages, once officers post them.</p>;
}

export function ClimbList({ climbs, empty }: { climbs: ScheduleClimb[]; empty: ReactNode }) {
  if (!climbs.length) return <p className="event-empty">{empty}</p>;
  return <div className="event-list">{climbs.map((c) => <ClimbRow key={c.id ?? c.eventId ?? c.title + c.dates} climb={c} />)}</div>;
}

function YearPicker({ year, thisYear }: { year: number | null; thisYear: number }) {
  const navigate = useNavigate();
  const [picked, setPicked] = useState(String(year ?? thisYear - 1));
  const years = Array.from({ length: thisYear - FIRST_YEAR }, (_, i) => thisYear - 1 - i);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    navigate(`${SCHEDULE_PATH}?year=${picked}#open-climbs`);
  };
  return (
    <form className="year-picker" onSubmit={submit}>
      <div className="editor-field"><label htmlFor="past-year">Past years</label><select id="past-year" value={picked} onChange={(e) => setPicked(e.target.value)}>{years.map((y) => <option key={y}>{y}</option>)}</select></div>
      <button className="btn" type="submit">Show</button>
    </form>
  );
}

// ?year=YYYY (a past year) → that year's archive; anything else → this year.
function useArchiveYear(thisYear: number): number | null {
  const [params] = useSearchParams();
  const year = Number(params.get('year'));
  return Number.isInteger(year) && year >= FIRST_YEAR && year < thisYear ? year : null;
}

function Schedule({ year, thisYear }: { year: number | null; thisYear: number }) {
  const { upcoming, completed, loading } = useClimbSchedule(year);
  const [type, setType] = useState('');
  if (loading) return <Skeleton label="Loading climbs…" />;
  if (year !== null) {
    return (
      <>
        {completed.length > 0 && <p className="event-guide">{completed.length} climb{completed.length === 1 ? '' : 's'} recorded in {year}.</p>}
        <ClimbList climbs={completed} empty={`No climbs recorded for ${year} yet.`} />
        <div className="event-cta"><Link className="btn btn-primary" to={`${SCHEDULE_PATH}#open-climbs`}>This year&apos;s climbs</Link></div>
        <YearPicker key={year} year={year} thisYear={thisYear} />
      </>
    );
  }
  return (
    <>
      <p className="event-guide">New to mountaineering? <Link to="/activities/open-climbs/guide">Read the beginner guide</Link>: ratings, what to bring, what to expect.</p>
      <SampleNote climbs={upcoming} />
      <TypeFilter climbs={upcoming} type={type} onType={setType} />
      <ClimbList climbs={type ? upcoming.filter((c) => c.type === type) : upcoming} empty={NO_UPCOMING} />
      <div className="event-cta"><Link className="btn btn-primary" to={CLIMB_FIRST}>How to join a climb <span aria-hidden="true">→</span></Link></div>
      {completed.length > 0 && (
        <>
          <h3 className="event-subhead">Completed in {thisYear}</h3>
          <ClimbList climbs={completed.slice(0, DONE_SHOWN)} empty="" />
          {completed.length > DONE_SHOWN && (
            <details className="more-climbs">
              <summary>Show {completed.length - DONE_SHOWN} more</summary>
              <ClimbList climbs={completed.slice(DONE_SHOWN)} empty="" />
            </details>
          )}
        </>
      )}
      <YearPicker year={null} thisYear={thisYear} />
    </>
  );
}

function Preview({ limit }: { limit: number }) {
  const { upcoming, loading } = useClimbSchedule(null);
  return (
    <>
      {!loading && <SampleNote climbs={upcoming} />}
      {!loading && <ClimbList climbs={upcoming.slice(0, limit)} empty={NO_UPCOMING} />}
      <div className="event-cta"><Link className="btn btn-primary" to={SCHEDULE_PATH}>See all open climbs <span aria-hidden="true">→</span></Link></div>
    </>
  );
}

export default function OpenClimbs({ limit }: Props) {
  const thisYear = manilaYear(new Date());
  const year = useArchiveYear(thisYear);
  const h = useHeading('openClimbs');
  let heading = 'Next on the schedule.';
  if (limit) heading = h.title; // the Activities banner above already says "Climb with us."
  else if (year !== null) heading = `Climbs in ${year}.`;
  return (
    <section className="section open-climbs" id="open-climbs">
      <div className="shell">
        <div className="section-head">
          <div>{h.eyebrow && <div className="eyebrow" style={{ color: '#f2d65d' }}>{h.eyebrow}</div>}<h2>{heading}</h2></div>
          {limit && h.intro && <p>{h.intro}</p>}
        </div>
        {limit ? <Preview limit={limit} /> : <Schedule year={year} thisYear={thisYear} />}
      </div>
    </section>
  );
}
