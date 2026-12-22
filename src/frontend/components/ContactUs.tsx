import { Link } from 'react-router-dom';
import { useSiteSettings } from '../services/useSiteData';
import InquiryForm from './InquiryForm';

// Contact page: whatever contact details admins set in Site settings, then the inquiry form (always there).
export default function ContactUs() {
  const { contactName, contactPhone, membershipEmail, socials } = useSiteSettings();
  const any = Boolean(contactPhone || membershipEmail || socials.length);
  return (
    <>
      <section className="section page-section"><div className="shell">
        <h2>Reach MMS</h2>
        {any ? (
          <ul className="plain-list">
            {membershipEmail && <li><strong>Email:</strong> <a href={`mailto:${membershipEmail}`}>{membershipEmail}</a></li>}
            {contactPhone && <li><strong>Call or text:</strong> <a href={`tel:${contactPhone.replace(/[^\d+]/g, '')}`}>{[contactName, contactPhone].filter(Boolean).join(' · ')}</a></li>}
            {socials.length > 0 && <li><strong>Follow us:</strong> {socials.map((s, i) => <span key={s.label}>{i > 0 && ' · '}<a href={s.href} target="_blank" rel="noopener noreferrer">{s.label}</a></span>)}</li>}
          </ul>
        ) : <p>Send us a message below and an officer will reply.</p>}
        <p className="climb-muted">Want to join? See <Link to="/membership/join">how to join</Link>. Questions about a climb you registered for? Open it in <Link to="/account/climbs">My climbs</Link>. Common answers are in <Link to="/help">Help</Link>.</p>
      </div></section>
      <InquiryForm title="Send us a message" back="/about/contact#inquiry" />
    </>
  );
}
