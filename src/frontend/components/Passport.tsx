import { Link } from 'react-router-dom';

// Member login: points to the real account sign-in (Google or email).
export default function Passport() {
  return (
    <section className="section">
      <div className="shell">
        <div className="passport">
          <div className="eyebrow" style={{ color: '#f2d65d' }}>Your account</div>
          <h2>Sign in to MMS.</h2>
          <p>Members, guests and officers use one sign-in, with Google or email. See your climbs, registrations, payments and notifications in one place.</p>
          <div className="passport-actions">
            <Link className="btn btn-primary" to="/account/sign-in">Sign in</Link>
          </div>
        </div>
      </div>
    </section>
  );
}
