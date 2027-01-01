import { useState } from 'react';
import AccountGate from '../components/AccountGate';
import GearHistory from '../components/GearHistory';
import GearImport from '../components/GearImport';
import GearSummary from '../components/GearSummary';
import CollectionEditor from '../components/CollectionEditor';
import PageHero from '../components/PageHero';
import { canSeeGear, gearSpec } from '../data/gear';

// MMS gear count and who holds each piece, so every officer can see it.
export default function GearPage() {
  const [version, setVersion] = useState(0);
  const [imports, setImports] = useState(0);
  const changed = () => setVersion((v) => v + 1);
  return (
    <>
      <PageHero compact eyebrow="Officers" title="MMS gear" intro="What MMS owns, how many, and who has it now." image="/images/page-surveys.webp" />
      <main><section className="section page-section"><div className="shell register-shell">
        <AccountGate allow={canSeeGear} what="the gear list" who="admins and BOT, ExeCom and TCom members">{() => <><GearSummary version={version} /><GearHistory /><GearImport onImported={() => { changed(); setImports((n) => n + 1); }} /><CollectionEditor version={imports} spec={gearSpec} onSaved={changed} /></>}</AccountGate>
      </div></section></main>
    </>
  );
}
