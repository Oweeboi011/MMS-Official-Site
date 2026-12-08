import { imageSrc } from '../lib/asset';
import Initials from './Initials';
import { useExecom } from '../services/useSiteData';

export default function About() {
  const officers = useExecom();
  return (
    <section className="section about" id="about">
      <div className="shell">
        <div className="about-grid">
          <div>
            <div className="eyebrow" style={{ color: 'var(--red-ink)' }}>About MMS</div>
            <h2 className="about-title">Climbing together since 1994.</h2>
          </div>
          <div className="about-copy">
            <p>
              The Metropolitan Mountaineering Society is a Philippine mountaineering organization built on training,
              responsible exploration, leadership, and conservation.
            </p>
            <p>
              From weekend open climbs to multi-day major expeditions, our members train together, look after each other
              through our Search and Rescue Team, and give back to the communities and trails that host us.
            </p>
          </div>
        </div>
        {officers.length > 0 && (
          <div className="officers">
            {officers.map((o) => (
              <div className="officer" key={o.role + o.name}>{o.photo ? <img className="officer-photo" src={imageSrc(o.photo)} alt="" loading="lazy" /> : <Initials id="" name={o.name} size="large" />}<span>{o.role}</span><strong>{o.name}</strong></div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
