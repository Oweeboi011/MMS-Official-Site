import Hero from '../components/Hero';
import OpenClimbs from '../components/OpenClimbs';
import GuestGuide from '../components/GuestGuide';
import Announcements from '../components/Announcements';
import Faq from '../components/Faq';
import JoinCta from '../components/JoinCta';

// One job: get a visitor onto a climb. Hero (with the next climb) → schedule → how it works → membership → news → FAQ.
// Section card grids and merch live on their own pages (top nav).
export default function HomePage() {
  return (
    <>
      <Hero />
      <main>
        <OpenClimbs limit={3} />
        <GuestGuide />
        <JoinCta />
        <Announcements limit={2} />
        <Faq />
      </main>
    </>
  );
}
