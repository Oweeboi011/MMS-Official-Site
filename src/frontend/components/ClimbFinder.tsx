import { useState } from 'react';
import { Link } from 'react-router-dom';
import { climbFinder, type ExperienceOption } from '../data/content';
import { CLIMB_FIRST } from '../data/joinLinks';
import { recommendClimbs } from '../lib/recommend';
import { useClimbSchedule } from '../services/useSiteData';

// L7: suggests open climbs for a joiner's experience level (rules + copy in data/content.ts).
export default function ClimbFinder() {
  const [picked, setPicked] = useState<ExperienceOption | null>(null);
  const { upcoming, loading } = useClimbSchedule(null);
  const climbs = picked ? recommendClimbs(upcoming, picked.difficulties) : [];
  if (loading || !upcoming.length) return null; // nothing to suggest: Open Climbs' empty state points to the calendar

  return (
    <section className="climb-finder" id="find-a-climb" aria-label="Find a climb that fits you">
      <details className="shell more-climbs">
        <summary>New to hiking? Find a climb that fits your experience</summary>
        <fieldset className="finder-options">
          <legend>{climbFinder.question}</legend>
          {climbFinder.options.map((o) => (
            <label key={o.label} className={picked === o ? 'is-selected' : undefined}>
              <input type="radio" name="experience" checked={picked === o} onChange={() => setPicked(o)} />
              {o.label}
            </label>
          ))}
        </fieldset>
        {/* Always mounted so screen readers announce the first result too. */}
        <div className="finder-result" aria-live="polite">
          {picked && (
            <>
              <p>{picked.tip}</p>
              {climbs.length ? (
                <ul>{climbs.map((c) => <li key={c.title}><strong>{c.id ? <Link to={`/climbs/${c.id}`}>{c.title}</Link> : c.title}</strong> · {c.dates} · {c.difficulty}</li>)}</ul>
              ) : (
                <p>{climbFinder.none}</p>
              )}
              <Link className="btn btn-primary" to={CLIMB_FIRST}>How to join a climb <span aria-hidden="true">→</span></Link>
              <p className="finder-more">After your climb, <Link to="/surveys">tell us how it went</Link>.</p>
            </>
          )}
        </div>
      </details>
    </section>
  );
}
