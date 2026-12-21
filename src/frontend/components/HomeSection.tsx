import { accentVars } from '../lib/accent';
import type { CSSProperties } from 'react';
import { subpagePath, type SiteSection } from '../data/sitemap';
import { usePageHeadings } from '../services/useSiteData';
import LinkList from './LinkList';

// A section page's index (target of the top nav): one row per subpage.
export default function HomeSection({ section }: { section: SiteSection }) {
  const pageText = usePageHeadings(section);
  return (
    <section className="section home-section" id={section.slug} style={accentVars(section.accent) as CSSProperties}>
      <div className="shell">
        <LinkList label={`${section.label} pages`} items={section.pages.map((page) => ({ to: subpagePath(section, page), ...pageText(page) }))} />
      </div>
    </section>
  );
}
