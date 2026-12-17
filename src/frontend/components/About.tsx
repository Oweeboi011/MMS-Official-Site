import { lazy, Suspense } from 'react';
import PersonFace from './PersonFace';
import { paragraphsOf } from '../data/headings';
import { officers as defaultOfficers } from '../data/officers';
import { useExecom, useHeading } from '../services/useSiteData';

const ProfileButton = lazy(() => import('./members/ProfileButton'));

export default function About() {
  const officers = useExecom(defaultOfficers);
  const h = useHeading('about');
  return (
    <section className="section about" id="about">
      <div className="shell">
        <div className="about-grid">
          <div>
            {h.eyebrow && <div className="eyebrow" style={{ color: 'var(--red-ink)' }}>{h.eyebrow}</div>}
            <h2 className="about-title">{h.title}</h2>
          </div>
          <div className="about-copy">
            {paragraphsOf(h.intro).map((p) => <p key={p}>{p}</p>)}
          </div>
        </div>
        {officers.length > 0 && (
          <div className="officers">
            {officers.map((o) => (
              <div className="officer" key={o.role + o.name}><PersonFace photo={o.photo} uid={o.uid} name={o.name} /><span>{o.role}</span><Suspense fallback={<strong>{o.name}</strong>}><ProfileButton uid={o.uid ?? ''} name={o.name} here={{ role: o.role, title: h.title }} /></Suspense></div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
