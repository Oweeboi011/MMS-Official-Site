import { Link } from 'react-router-dom';
import { isMembersOnlyId, type RsvpStatus } from '../data/eventRsvp';
import type { EventRsvps } from '../services/useEventRsvps';

const LABEL: Record<RsvpStatus, string> = { going: 'Going', interested: 'Interested' };
const count = (n: number, word: string) => (n ? `${n} ${word}` : '');

// Facebook-style Going / Interested for one activity, with the counts under it. roster: Going also lists the
// member as a trainee (BMCM sessions).
export default function RsvpButtons({ id, title, rsvps, roster }: { id: string; title: string; rsvps: EventRsvps; roster?: boolean }) {
  if (!rsvps.signedIn) return <Link className="ev-signin" to="/account/sign-in">Sign in to say you’re going</Link>;
  if (isMembersOnlyId(id) && !rsvps.member && !rsvps.admin) return <p className="ev-rsvp-count">MMS members only</p>;
  const t = rsvps.tally(id);
  const summary = [count(t.going, 'going'), count(t.interested, 'interested')].filter(Boolean).join(' · ');
  return (
    <div className="ev-rsvp">
      <div className="ev-rsvp-buttons" role="group" aria-label={`Your answer for ${title}`}>
        {(['going', 'interested'] as const).map((s) => (
          <button key={s} type="button" className={`chip${t.mine === s ? ' is-on' : ''}`} aria-pressed={t.mine === s} onClick={() => rsvps.press(id, s, roster)}>
            {t.mine === s ? '✓ ' : ''}{LABEL[s]}
          </button>
        ))}
      </div>
      {summary && <p className="ev-rsvp-count">{summary}</p>}
    </div>
  );
}
