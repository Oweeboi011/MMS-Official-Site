import AccountGate from '../components/AccountGate';
import CollectionEditor from '../components/CollectionEditor';
import PageHero from '../components/PageHero';
import { canSeeGear, gearSpec } from '../data/gear';

// Club gear count and who holds each piece, so every officer can see it.
export default function GearPage() {
  return (
    <>
      <PageHero compact eyebrow="Officers" title="Club gear" intro="What MMS owns, how many, and who has it now." image="/images/page-surveys.webp" />
      <main><section className="section page-section"><div className="shell register-shell">
        <AccountGate allow={canSeeGear} what="the gear list" who="admins and BOT, ExeCom and TCom members">{() => <CollectionEditor spec={gearSpec} />}</AccountGate>
      </div></section></main>
    </>
  );
}
