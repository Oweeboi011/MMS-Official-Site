import PageHero from '../components/PageHero';
import ClimbContactsDirectory from '../components/ClimbContactsDirectory';

export default function AdminContactsPage() {
  return (
    <>
      <PageHero compact eyebrow="Admin" title="Climb contacts" intro="LGU and tourism offices, guides, porters, transport, DENR and homestays: kept for future climbs, plus those saved on each climb." image="/images/page-surveys.webp" />
      <main><section className="section page-section"><div className="shell"><ClimbContactsDirectory /></div></section></main>
    </>
  );
}
