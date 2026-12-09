import { climbRsvpId } from '../data/eventRsvp';
import type { ClimbDetail } from '../data/climbDetail';
import { useEventRsvps } from '../services/useEventRsvps';

// Registration not open yet: a signed-in person asks to hear when it opens (Interested on the climb, ADR 0013).
export default function NotifyMe({ climb }: { climb: ClimbDetail }) {
  const id = climbRsvpId(climb);
  const rsvps = useEventRsvps(id ? [id] : []);
  if (!id || !rsvps.signedIn) return null;
  const t = rsvps.tally(id);
  const on = t.mine === 'interested';
  const waiting = t.interested - (on ? 1 : 0);
  return (
    <div className="notify-me">
      <button type="button" className={`btn${on ? ' is-on' : ''}`} aria-pressed={on} onClick={() => rsvps.press(id, 'interested')}>
        {on ? '✓ You’ll hear when registration opens' : 'Notify me when registration opens'}
      </button>
      <p className="climb-muted">{on ? 'Officers will contact you when slots open. Tap again to cancel.' : 'Online registration opens soon.'}{waiting > 0 && ` ${waiting} other${waiting === 1 ? '' : 's'} waiting.`}</p>
      {rsvps.error && <p role="alert">{rsvps.error}</p>}
    </div>
  );
}
