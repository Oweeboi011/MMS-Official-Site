import { Fragment, lazy, Suspense } from 'react';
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

const sectionPriority = ['activities', 'training', 'membership'];
const homeSections = [...sitemap].sort((a, b) => {
  const aPriority = sectionPriority.indexOf(a.slug);
  const bPriority = sectionPriority.indexOf(b.slug);
  return (aPriority < 0 ? sectionPriority.length : aPriority) - (bPriority < 0 ? sectionPriority.length : bPriority);
});

export default function HomePage() {
  return (
    <>
      <Hero />
      <Ticker />
      <main>
        <Intro />
        {homeSections.map((section) => (
          <Fragment key={section.slug}>
            <HomeSection section={section} limit={3} />
            {section.slug === 'activities' && <OpenClimbs limit={4} />}
            {section.slug === 'membership' && <JoinCta />}
          </Fragment>
        ))}
        <Announcements limit={3} />
        <Suspense fallback={null}><HomeMerch /></Suspense>
        <Faq />
      </main>
    </>
  );
}
