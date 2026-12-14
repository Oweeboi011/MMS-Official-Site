import PageHero from '../components/PageHero';
import HomeSection from '../components/HomeSection';
import type { SiteSection } from '../data/sitemap';
import { useSectionHeading } from '../services/useSiteData';

// A section on its own page with every subpage card; home shows a short summary instead.
export default function SectionPage({ section }: { section: SiteSection }) {
  const h = useSectionHeading(section);
  return (
    <>
      <PageHero eyebrow={h.eyebrow} title={h.title} intro={h.intro} image={section.image} />
      <main>
        <HomeSection section={section} banner={false} />
      </main>
    </>
  );
}
