import { accentVars } from '../lib/accent';
import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { subpagePath, type SiteSection } from '../data/sitemap';
import { usePageHeadings } from '../services/useSiteData';
import GlossaryText from './GlossaryText';

// A section page's index (target of the top nav): one card per subpage.
export default function HomeSection({ section }: { section: SiteSection }) {
  const pageText = usePageHeadings(section);
  return (
    <section className="section home-section" id={section.slug} style={accentVars(section.accent) as CSSProperties}>
      <div className="shell">
        <div className="section-grid">
          {section.pages.map((page) => (
            <Link className="program-card" key={page.slug} to={subpagePath(section, page)}>
              <h3>{pageText(page).title}</h3>
              <p><GlossaryText text={pageText(page).intro} /></p>
              <span className="text-link">Learn more →</span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
