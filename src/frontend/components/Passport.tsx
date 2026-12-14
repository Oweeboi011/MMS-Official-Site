import { Link } from 'react-router-dom';
import { useHeading } from '../services/useSiteData';

// Member login: points to the real account sign-in (Google or email).
export default function Passport() {
  const h = useHeading('signIn');
  return (
    <section className="section">
      <div className="shell">
        <div className="passport">
          {h.eyebrow && <div className="eyebrow" style={{ color: '#f2d65d' }}>{h.eyebrow}</div>}
          <h2>{h.title}</h2>
          {h.intro && <p>{h.intro}</p>}
          <div className="passport-actions">
            <Link className="btn btn-primary" to="/account/sign-in">Sign in</Link>
          </div>
        </div>
      </div>
    </section>
  );
}
