import { Fragment, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { heroImage } from '../lib/asset';
import { titleLines } from '../data/headings';
import { useHeading } from '../services/useSiteData';
import NextClimb from './NextClimb';

export default function Hero() {
  const h = useHeading('hero');
  return (
    <header className="hero" id="home" style={{ '--hero-image': heroImage('/images/hero-pulag-sunrise.webp', 1) } as CSSProperties}>
      <div className="shell hero-content">
        {h.eyebrow && <div className="eyebrow">{h.eyebrow}</div>}
        <h1>{titleLines(h.title).map((line, i) => <Fragment key={line}>{i > 0 && <br />}{line}</Fragment>)}</h1>
        {h.intro && <p className="hero-copy">{h.intro}</p>}
        <div className="hero-actions">
          <Link className="btn btn-primary" to="/activities/open-climbs">See open climbs <span aria-hidden="true">→</span></Link>
          <Link className="btn btn-ghost" to="/membership/join">Become a member</Link>
        </div>
        <NextClimb />
      </div>
    </header>
  );
}
