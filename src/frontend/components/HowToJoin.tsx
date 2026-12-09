import SectionHead from './SectionHead';
import Steps from './Steps';
import { useHeading, useSiteSettings } from '../services/useSiteData';

export default function HowToJoin() {
  const { joinSteps } = useSiteSettings();
  const note = useHeading('joinNote').intro;
  return (
    <section className="section" id="membership">
      <div className="shell">
        <SectionHead block="howToJoin" color="var(--red-ink)" />
        <Steps steps={joinSteps} />
        {note && <p className="fine-print">{note}</p>}
      </div>
    </section>
  );
}
