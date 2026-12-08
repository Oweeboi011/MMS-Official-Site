import { Fragment } from 'react';
import { Link } from 'react-router-dom';
import { titleLines } from '../data/headings';
import { useHeading, useSiteSettings } from '../services/useSiteData';
import GlossaryText from './GlossaryText';

export default function Hero() {
  const { heroMeta } = useSiteSettings();
  const h = useHeading('hero');
  return (
    <header className="hero" id="home">

      <div className="shell hero-content">
        {h.eyebrow && <div className="eyebrow">{h.eyebrow}</div>}
        <h1>{titleLines(h.title).map((line, i) => <Fragment key={line}>{i > 0 && <br />}{line}</Fragment>)}</h1>
        {h.intro && <p className="hero-copy">{h.intro}</p>}
        <div className="hero-actions">
          <Link className="btn btn-primary" to="/activities/open-climbs">Join an open climb <span aria-hidden="true">→</span></Link>
          <Link className="btn btn-ghost" to="/membership/join">Become a member</Link>
        </div>
        <div className="hero-meta" role="group" aria-label="Highlights">
          {heroMeta.map((item) => (
            <div key={item.label}><strong><GlossaryText text={item.value} /></strong><span>{item.label}</span></div>
          ))}
        </div>
      </div>
    </header>
  );
}
