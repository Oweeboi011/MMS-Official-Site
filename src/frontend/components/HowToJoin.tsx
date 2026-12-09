import SectionHead from './SectionHead';
import { useHeading, useSiteSettings } from '../services/useSiteData';

export default function HowToJoin() {
  const { joinSteps } = useSiteSettings();
  const note = useHeading('joinNote').intro;
  return (
    <section className="section" id="membership">
      <div className="shell">
        <SectionHead block="howToJoin" color="var(--red-ink)" />
        <ol className="steps">
          {joinSteps.map((step) => (
            <li className="step" key={step.tag}>
              <span className="step-num">{step.tag}</span>
              <h3>{step.title}</h3>
              <p>{step.description}</p>
            </li>
          ))}
        </ol>
        {note && <p className="fine-print">{note}</p>}
      </div>
    </section>
  );
}
