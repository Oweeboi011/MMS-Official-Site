import SectionHead from './SectionHead';
import { useFaqs } from '../services/useSiteData';

export default function Faq() {
  const faqs = useFaqs();
  return (
    <section className="section" id="faq">
      <div className="shell">
        <SectionHead block="faq" color="var(--red-ink)" />
        <div className="faq">
          {faqs.map((item) => (
            <details key={item.q}>
              <summary>{item.q}</summary>
              <p>{item.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
