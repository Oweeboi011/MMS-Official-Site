import { useState } from 'react';
import AccountGate from '../components/AccountGate';
import GearSummary from '../components/GearSummary';
import CollectionEditor from '../components/CollectionEditor';
import PageHero from '../components/PageHero';
import { canSeeGear, gearSpec } from '../data/gear';

// MMS gear count and who holds each piece, so every officer can see it.
export default function GearPage() {
  const [version, setVersion] = useState(0);
  return (
    <>
      <PageHero compact eyebrow="Officers" title="MMS gear" intro="What MMS owns, how many, and who has it now." image="/images/page-surveys.webp" />
      <main><section className="section page-section"><div className="shell register-shell">
        <AccountGate allow={canSeeGear} what="the gear list" who="admins and BOT, ExeCom and TCom members">{() => <><GearSummary version={version} /><CollectionEditor spec={gearSpec} onSaved={() => setVersion((v) => v + 1)} /></>}</AccountGate>
      </div></section></main>
    </>
  );
}
