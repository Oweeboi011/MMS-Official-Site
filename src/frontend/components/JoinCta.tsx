import { useHeading, useSiteSettings } from '../services/useSiteData';

export default function JoinCta() {
  const { membershipEmail, motto } = useSiteSettings();
  const h = useHeading('joinCta');
  return (
    <section className="cta" id="join">
      <div className="shell">
        {(h.eyebrow || motto) && <div className="eyebrow">{h.eyebrow || motto}</div>}
        <h2>{h.title}</h2>
        {h.intro && <p>{h.intro}</p>}
        {membershipEmail && <a className="btn" href={`mailto:${membershipEmail}?subject=MMS%20Membership%20Inquiry`}>Start membership inquiry</a>}
      </div>
    </section>
  );
}
