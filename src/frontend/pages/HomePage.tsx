import { Fragment, lazy, Suspense, type ReactNode } from 'react';
import Hero from '../components/Hero';
import Ticker from '../components/Ticker';
import Intro from '../components/Intro';
import HomeSection from '../components/HomeSection';
import OpenClimbs from '../components/OpenClimbs';
import Announcements from '../components/Announcements';
import Faq from '../components/Faq';
import JoinCta from '../components/JoinCta';
import { sitemap } from '../data/sitemap';

const HomeMerch = lazy(() => import('../components/merch/HomeMerch'));

// Live previews shown right after a section's cards.
const previews: Record<string, ReactNode> = {
  activities: <OpenClimbs limit={4} />,
};

export default function HomePage() {
  return (
    <>
      <Hero />
      <Ticker />
      <main>
        <Intro />
        {/* What's new: merch on sale, then the latest announcements */}
        <Suspense fallback={null}><HomeMerch /></Suspense>
        <Announcements limit={3} />
        {sitemap.map((section) => (
          <Fragment key={section.slug}>
            <HomeSection section={section} limit={3} />
            {previews[section.slug]}
          </Fragment>
        ))}
        <Faq />
        <JoinCta />
      </main>
    </>
  );
}
