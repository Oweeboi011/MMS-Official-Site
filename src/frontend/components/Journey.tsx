import SectionHead from './SectionHead';
import { useSiteSettings } from '../services/useSiteData';

export default function Journey() {
  const { journey } = useSiteSettings();
  return (
    <section className="section journey" id="journey">
      <div className="shell">
        <SectionHead block="journey" />
        <div className="journey-grid">
          {journey.map((step) => (
            <article className="journey-card" key={step.tag}>
              <span className="card-number">{step.tag}</span>
              <div><h3>{step.title}</h3><p>{step.description}</p></div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
