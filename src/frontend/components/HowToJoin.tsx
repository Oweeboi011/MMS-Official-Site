import SectionHead from './SectionHead';
import { useSiteSettings } from '../services/useSiteData';

export default function HowToJoin() {
  const { joinSteps } = useSiteSettings();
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
        <p className="fine-print">Membership and BMC fees, schedules, and requirements will be announced each season.</p>
      </div>
    </section>
  );
}
