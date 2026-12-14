import { Link } from 'react-router-dom';
import { SIGN_UP } from '../data/joinLinks';
import { registrationEnabled } from '../services/firebaseEnv';
import { useSiteSettings } from '../services/useSiteData';
import SectionHead from './SectionHead';
import Steps from './Steps';

// A guest's first climb, step by step. Until online registration opens, says how to join a climb meanwhile.
export default function GuestGuide() {
  const { guestSteps } = useSiteSettings();
  return (
    <section className="section" id="climb-first">
      <div className="shell">
        <SectionHead block="guestGuide" color="var(--green-ink)" />
        <Steps steps={guestSteps} />
        {!registrationEnabled && (
          <p className="guest-note" role="note">
            Online registration for climbs opens soon. Create your account now, then press <strong>Notify me</strong> on any open climb: officers will contact you when slots open.
          </p>
        )}
        <div className="join-path-actions">
          <Link className="btn btn-primary" to={SIGN_UP}>Create a free account</Link>
          <Link className="btn" to="/activities/open-climbs">See open climbs</Link>
        </div>
      </div>
    </section>
  );
}
