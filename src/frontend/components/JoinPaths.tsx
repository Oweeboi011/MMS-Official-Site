import { Link } from 'react-router-dom';
import { ASK_US, CLIMB_FIRST, SIGN_UP } from '../data/joinLinks';
import { useHeading } from '../services/useSiteData';

// Two ways in, side by side: climb as a guest first (most people), or ask about membership straight away.
export default function JoinPaths() {
  const guest = useHeading('guestPath');
  const member = useHeading('memberPath');
  return (
    <section className="section join-paths" aria-label="Ways to join MMS">
      <div className="shell join-paths-grid">
        <article className="join-path is-primary">
          {guest.eyebrow && <div className="eyebrow">{guest.eyebrow}</div>}
          <h2>{guest.title}</h2>
          {guest.intro && <p>{guest.intro}</p>}
          <div className="join-path-actions">
            <Link className="btn btn-primary" to={SIGN_UP}>Create a free account</Link>
            <Link className="text-link" to={CLIMB_FIRST}>How it works →</Link>
          </div>
        </article>
        <article className="join-path">
          {member.eyebrow && <div className="eyebrow">{member.eyebrow}</div>}
          <h2>{member.title}</h2>
          {member.intro && <p>{member.intro}</p>}
          <div className="join-path-actions">
            <Link className="btn" to={ASK_US}>Ask about membership</Link>
          </div>
        </article>
      </div>
    </section>
  );
}
