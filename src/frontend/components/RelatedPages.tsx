import { Link } from 'react-router-dom';
import { sectionPath, subpagePath, type SiteSection, type SiteSubpage } from '../data/sitemap';
import { useHeading, usePageHeadings } from '../services/useSiteData';
import LinkList from './LinkList';

interface Props {
  section: SiteSection;
  page: SiteSubpage;
}

// Bottom-of-page links to the other pages in the same section, shown on every subpage.
export default function RelatedPages({ section, page }: Props) {
  const pageText = usePageHeadings(section);
  const h = useHeading('related');
  return (
    <aside className="section related" aria-label={`More in ${section.label}`}>
      <div className="shell">
        <div className="section-head">
          <div><div className="eyebrow" style={{ color: 'var(--red-ink)' }}>{[h.eyebrow, section.label].filter(Boolean).join(' ')}</div><h2>{h.title}</h2></div>
          <Link className="text-link" to={sectionPath(section)}>← Back to {section.label}</Link>
        </div>
        <LinkList label={`More in ${section.label}`} items={section.pages.filter((p) => p.slug !== page.slug).map((p) => ({ to: subpagePath(section, p), ...pageText(p) }))} />
      </div>
    </aside>
  );
}
