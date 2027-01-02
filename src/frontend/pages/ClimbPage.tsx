import { Suspense, lazy, useState, useSyncExternalStore } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import ClimbActionBar from '../components/ClimbActionBar';
import ClimbAside from '../components/ClimbAside';
import ClimbItinerary from '../components/ClimbItinerary';
import ClimbNotices from '../components/ClimbNotices';
import ClimbMountains from '../components/ClimbMountains';
import ClimbPhotos from '../components/ClimbPhotos';
import ClimbWeather from '../components/ClimbWeather';
import ContentBlocks from '../components/ContentBlocks';
import ClimbMerch from '../components/merch/ClimbMerch';
import PrintHead from '../components/PrintHead';
import PageHero from '../components/PageHero';
import TrailMaps from '../components/TrailMaps';
import { defaultPacking, type ClimbDetail } from '../data/climbDetail';
import { climbTrail } from '../data/breadcrumbs';
import { isTraining } from '../data/climbs';
import type { MyClimb } from '../data/myClimbs';
import { leaveNoTrace } from '../data/leaveNoTrace';
import type { ContentBlock } from '../data/subpages';
import { readSignedInHint, subscribeSignedInHint } from '../lib/signedInHint';
import { registrationEnabled } from '../services/firebaseEnv';
import { eventPath, recordEvent } from '../data/eventPaths';
import { subpageContent } from '../data/subpages';
import { useClimb, useClimbAddress } from '../services/useClimb';
import { useLiveBlocks } from '../services/useSiteData';

// Registrants-only section needs the Firebase SDK: its own chunk, only when registration is on.
const RegistrantArea = lazy(() => import('../components/RegistrantArea'));
const RegistrationProbe = lazy(() => import('../components/RegistrationProbe'));

const SCHEDULE = '/activities/open-climbs';
const CALENDAR = '/activities/calendar';
const HERO_IMAGE = '/images/page-open-climbs.webp';
const heroOf = (c: { poster?: string }) => c.poster ?? HERO_IMAGE; // the poster is the banner, like event pages

const active = (climb: ClimbDetail) => !climb.over && !climb.cancelled;

function notice(climb: ClimbDetail): string {
  if (climb.cancelled) return climb.cancellationReason ? 'This climb was cancelled. Reason: ' + climb.cancellationReason : 'This climb was cancelled.';
  if (climb.postponed) return 'This climb is postponed. New dates will be posted here.';
  if (climb.over) return 'This climb is completed.';
  if (climb.status === 'Closed') return 'Registration for this climb is closed.';
  if (climb.status === 'Planned') return 'This climb is planned. Dates and registration will be posted here.';
  return climb.slotsLeft === 0 ? 'This climb is full. New registrations join the waitlist and move up if a slot opens.' : '';
}

const eyebrow = (climb: ClimbDetail) => (isTraining(climb) ? 'Training climb · BMCM · MMS members only' : `${climb.type} climb · Guests welcome`);
const paras = (text: string) => text.split(/\n{2,}/);

// Training climbs: course details and what's expected, shown even before officers fill them in.
function training(climb: ClimbDetail): ContentBlock[] {
  if (!isTraining(climb)) return [];
  const soon = 'Posted soon by the training officers.';
  return [ // rich text, folded, as on training session pages
    { type: 'rich', eyebrow: 'Training (BMCM)', title: 'What trainees will do.', text: climb.courseDetails || soon, collapse: true },
    { type: 'rich', eyebrow: 'Training (BMCM)', title: 'What is expected of trainees.', text: climb.expectations || soon, collapse: true },
  ];
}

function profile(climb: ClimbDetail): ContentBlock[] {
  const about = [climb.description, climb.features && `Features: ${climb.features}`].filter(Boolean).join('\n\n');
  return [
    ...training(climb),
    ...(about ? [{ type: 'text' as const, eyebrow: 'About the climb', paragraphs: paras(about) }] : []),
  ];
}

// The climb's poster, after About the climb (owner ask 2026-12-09); full size in a new tab.
function Poster({ climb }: { climb: ClimbDetail }) {
  if (!climb.poster) return null;
  return (
    <section className="section page-section climb-poster" aria-label="Poster">
      <a href={climb.poster} target="_blank" rel="noopener noreferrer"><img src={climb.poster} alt={`Poster: ${climb.title} (opens full size in a new tab)`} loading="lazy" /></a>
    </section>
  );
}

function outreach(climb: ClimbDetail): ContentBlock[] {
  return [
    ...(climb.drive && active(climb) ? [{ type: 'text' as const, eyebrow: 'Outreach', title: climb.drive.beneficiary ? `Donation drive for ${climb.drive.beneficiary}.` : 'Donation drive.', paragraphs: [climb.drive.description || 'This climb collects donations for a community on the trail. Registrants can pledge cash or items on My Climbs.', ...(climb.drive.items.length ? [`Needed: ${climb.drive.items.join(', ')}.`] : [])] }] : []),
  ];
}

function prep(climb: ClimbDetail): ContentBlock[] {
  return [
    { type: 'checklist', eyebrow: 'Pack', title: 'Things to bring.', items: climb.thingsToBring.length ? climb.thingsToBring : defaultPacking },
    { type: 'checklist', eyebrow: 'Leave No Trace', title: 'The 7 LNT principles.', items: leaveNoTrace },
  ];
}

function Missing({ loading }: { loading: boolean }) {
  return (
    <>
      <PageHero trail={climbTrail(false)} eyebrow="Open climbs" title={loading ? 'Loading climb…' : 'Climb not found'} intro={loading ? '' : 'This climb isn’t on the schedule. It may have been removed or the link is wrong.'} image={HERO_IMAGE} />
      <main><section className="section"><div className="shell">{!loading && <Link className="btn btn-primary" to={SCHEDULE}>See all open climbs</Link>}</div></section></main>
    </>
  );
}

// Only for climbs still ahead: itinerary, forecast, water warning.
function ClimbInfo({ climb }: { climb: ClimbDetail }) {
  return (
    <>
      <ClimbItinerary days={climb.itinerary} />
      <ClimbWeather climb={climb} />
      <section className="climb-block" aria-labelledby="climb-water">
        <h2 id="climb-water">Water source information</h2>
        <p className={climb.waterNote ? undefined : 'climb-muted'}>{climb.waterNote || 'Not posted yet. Ask the climb officers.'}</p>
      </section>
    </>
  );
}

function ClimbView({ climb, path }: { climb: ClimbDetail; path: string }) {
  const id = climb.id ?? '';
  // Signed-in members get the registrants-only section (meetings, resources, who's joining) even before the switch;
  // visitors who aren't signed in never load the Firebase SDK here.
  const signedIn = useSyncExternalStore(subscribeSignedInHint, readSignedInHint, () => false);
  const [registered, setRegistered] = useState<MyClimb | null>(null);
  const note = notice(climb);
  return (
    <>
      <PageHero trail={climbTrail(isTraining(climb))} eyebrow={eyebrow(climb)} title={climb.title} intro={[climb.dates, climb.location].filter(Boolean).join(' · ')} image={heroOf(climb)} />
      <main>
        <section className="section page-section climb-page">
          <div className="shell climb-layout">
            <PrintHead title={climb.title} dates={climb.dates} place={climb.location} path={path} />
            <ClimbAside climb={climb} id={id} registered={registered} />
            <ClimbActionBar climb={climb} id={id} registered={Boolean(registered)} />
            {signedIn && !climb.cancelled && !climb.over && <Suspense fallback={null}><RegistrationProbe climbId={id} onFound={setRegistered} /></Suspense>}
            <div className="climb-main">
              {note && <p className="climb-notice" role="note">{note}</p>}
              <ClimbNotices climb={climb} />
              <div className="climb-profile"><ContentBlocks blocks={profile(climb)} /></div>
              {(registrationEnabled || signedIn) && !climb.cancelled && <Suspense fallback={null}><RegistrantArea climb={climb} /></Suspense>}
              <Poster climb={climb} />
              <ClimbMerch climbId={id} />
              <ContentBlocks blocks={outreach(climb)} />
              <ClimbMountains mountains={climb.mountains} />
              <ClimbPhotos photos={climb.photos.map((url) => ({ url }))} title={climb.title} />
              {!climb.cancelled && <ClimbInfo climb={climb} />}
              <TrailMaps maps={climb.trailMaps} title={climb.title} />
              <ContentBlocks blocks={prep(climb)} />
            </div>
          </div>
        </section>
      </main>
    </>
  );
}

// One page per event: a record linked from the calendar opens on that event's page (owner 2026-12-30).
function TrainingRecord({ climb, path }: { climb: ClimbDetail; path: string }) {
  const blocks = useLiveBlocks(CALENDAR, subpageContent[CALENDAR]);
  if (!blocks) return <Missing loading />;
  const event = recordEvent(blocks.flatMap((b) => (b.type === 'calendar' ? b.events : [])), climb.id ?? '');
  return event ? <Navigate replace to={eventPath(event)} /> : <ClimbView climb={climb} path={path} />;
}

export default function ClimbPage() {
  const { id = '' } = useParams();
  const climb = useClimb(id);
  const address = useClimbAddress(climb, id);
  if (!climb) return <Missing loading={climb === undefined} />;
  const path = `/climbs/${address ?? id}`;
  if (!isTraining(climb)) return <ClimbView climb={climb} path={path} />;
  return id === climb.id || id === address ? <TrainingRecord climb={climb} path={path} /> : <Missing loading />;
}
