import { Link } from 'react-router-dom';
import { ASK_US, CLIMB_FIRST } from '../data/joinLinks';
import { useHeading, useSiteSettings } from '../services/useSiteData';

export default function JoinCta() {
  const { motto } = useSiteSettings();
  const h = useHeading('joinCta');
  return (
    <section className="cta" id="join">
      <div className="shell">
        {(h.eyebrow || motto) && <div className="eyebrow">{h.eyebrow || motto}</div>}
        <h2>{h.title}</h2>
        {h.intro && <p>{h.intro}</p>}
        <div className="join-path-actions">
          <Link className="btn btn-primary" to={CLIMB_FIRST}>Climb with us first</Link>
          <Link className="btn" to={ASK_US}>Ask about membership</Link>
        </div>
      </div>
    </section>
  );
}
