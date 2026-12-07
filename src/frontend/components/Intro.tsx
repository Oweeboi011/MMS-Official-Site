import { useSiteSettings } from '../services/useSiteData';

export default function Intro() {
  const { stats } = useSiteSettings();
  return (
    <section className="section">
      <div className="shell">
        <div className="intro-grid">
          <div className="statement">Built for the climb.<br /><span className="accent">Grounded in community.</span></div>
          <p className="intro-copy">
            The experience moves from discovery to training, expeditions, and stewardship: start with an open climb,
            train with us, and keep climbing with your trail family.
          </p>
        </div>
        <div className="stats">
          {stats.map((stat) => (
            <div className="stat" key={stat.label}><strong>{stat.value}</strong><span>{stat.label}</span></div>
          ))}
        </div>
      </div>
    </section>
  );
}
