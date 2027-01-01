import { runsClimbs } from '../data/contentRights';
import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import AdminStats from '../components/admin/AdminStats';
import ClimbEditModal from '../components/ClimbEditModal';
import ClimbPayments from '../components/admin/ClimbPayments';
import PageHero from '../components/PageHero';
import RegistrationTable, { ClimbManagerGate } from '../components/admin/RegistrationTable';
import TransportPanel from '../components/admin/TransportPanel';
import ClimbContactsPanel from '../components/admin/ClimbContactsPanel';
import DonationsPanel from '../components/admin/DonationsPanel';
import FeedbackPanel from '../components/admin/FeedbackPanel';
import ClimbTasksPanel from '../components/admin/ClimbTasksPanel';
import ClimbHistoryPanel from '../components/admin/ClimbHistoryPanel';
import NotifyListPanel from '../components/admin/NotifyListPanel';
import ClimbersPanel from '../components/admin/ClimbersPanel';
import SharingPanel from '../components/admin/SharingPanel';
import SelfPaidPanel from '../components/admin/SelfPaidPanel';
import ExpensesPanel from '../components/admin/ExpensesPanel';
import CloseoutPanel from '../components/admin/CloseoutPanel';
import MeetingsEditor, { type LinksStore } from '../components/admin/MeetingsEditor';
import WalkInForm from '../components/admin/WalkInForm';
import { useAdminList } from '../components/admin/useAdminList';
import { summary, toCsv, type AdminReg } from '../data/adminRegistrations';
import { recordStatus, type ClimbDetail } from '../data/climbDetail';
import { climbTrail } from '../data/breadcrumbs';
import { isTraining } from '../data/climbs';
import { downloadCsv } from '../lib/download';
import type { Account } from '../services/auth';
import { addWalkIn, climbRegistrations } from '../services/adminRegistrations';
import { loadClimbPrivateRaw, saveClimbPrivate } from '../services/climbPrivate';
import { useClimb } from '../services/useClimb';
import { CLIMB_TABS, climbTab, type ClimbTab } from '../data/climbAdminTabs';
import { peso } from '../lib/peso';


function EditClimb({ id, title }: { id: string; title: string }) {
  const [editing, setEditing] = useState(false);
  return (
    <>
      <button type="button" className="btn" aria-haspopup="dialog" onClick={() => setEditing(true)}>Edit climb</button>
      {editing && <ClimbEditModal id={id} title={title} onClose={() => setEditing(false)} />}
    </>
  );
}

const climbRef = (id: string, c: ClimbDetail | null | undefined) => ({ id, title: c?.title ?? id, dateLabel: c?.dates ?? '', location: c?.location ?? '' });

function CloseoutForClimb({ climbId, climb, regs }: { climbId: string; climb: ClimbDetail | null | undefined; regs: AdminReg[] }) {
  return <CloseoutPanel climbId={climbId} climbStatus={recordStatus(climb)} training={Boolean(climb && isTraining(climb))} postponed={climb?.postponed === true} regs={regs} />;
}

// The climb's required documents, in the shape missingDocs reads, so rows flag what's missing.
const docFlags = (climbId: string, climb: ClimbDetail | null | undefined) =>
  new Map([[climbId, { requires: Object.fromEntries((climb?.requiredDocs ?? []).map((d) => [d.requiresField, true])) }]]);

type TabProps = { tab: ClimbTab; climbId: string; climb: ClimbDetail | null | undefined; admin: Account; rows: AdminReg[]; busy: boolean; run: (a: () => Promise<void>) => Promise<boolean>; meetingsStore: LinksStore };

function TabPanel({ tab, climbId, climb, admin, rows, busy, run, meetingsStore }: TabProps) {
  const ref = climbRef(climbId, climb);
  const isAdmin = admin.role === 'admin'; // admin-only panels (rules: admins only); TCom on a training sees the rest
  const panels: Record<ClimbTab, ReactNode> = {
    registrations: (
      <>
        <WalkInForm busy={busy} canPickAccount={isAdmin} run={run} add={(w) => addWalkIn(ref, w, admin.email)} />
        <RegistrationTable regs={rows} admin={admin} run={run} busy={busy} flags={docFlags(climbId, climb)} />
        <ClimbersPanel regs={rows} />
        {isAdmin && <NotifyListPanel climb={climb} />}
      </>
    ),
    money: (
      <>
        <ClimbPayments climb={climb} regs={rows} uid={admin.uid} />
        <ExpensesPanel climbId={climbId} regs={rows} run={run} busy={busy} training={Boolean(climb && isTraining(climb))} />
        <SharingPanel climbId={climbId} regs={rows} run={run} busy={busy} />
        <SelfPaidPanel regs={rows} />
        <DonationsPanel drive={climb?.drive} regs={rows} />
      </>
    ),
    logistics: (
      <>
        <TransportPanel climbId={climbId} regs={rows} points={climb?.pickupPoints} run={run} busy={busy} />
        <MeetingsEditor store={meetingsStore} title="Pre-climb meetings and resources (registrants only)" meetingsLabel="Pre-climb meetings" run={run} busy={busy} />
        {isAdmin && <ClimbContactsPanel climbId={climbId} title={ref.title} run={run} busy={busy} />}
        {isAdmin && <ClimbTasksPanel climbId={climbId} account={admin} start={climb?.start ? climb.start.toLocaleDateString('en-CA', { timeZone: 'Asia/Manila' }) : ''} />}
      </>
    ),
    report: (
      <>
        <CloseoutForClimb climbId={climbId} climb={climb} regs={rows} />
        {isAdmin && <FeedbackPanel climbId={climbId} climbTitle={ref.title} />}
        {isAdmin && <ClimbHistoryPanel climbId={climbId} regs={rows} />}
      </>
    ),
  };
  return panels[tab];
}

function Registrations({ climbId, climb, admin }: { climbId: string; climb: ClimbDetail | null | undefined; admin: Account }) {
  const load = useCallback(() => climbRegistrations(climbId), [climbId]);
  const { rows, message, busy, run } = useAdminList(load);
  const [params] = useSearchParams();
  const meetingsStore = useMemo<LinksStore>(() => ({
    load: () => loadClimbPrivateRaw(climbId).then((d) => ({ meetings: d.preClimbMeetings, resources: d.resources })),
    save: ({ meetings, resources }) => saveClimbPrivate(climbId, { preClimbMeetings: meetings, resources }),
  }), [climbId]);
  if (!rows) return <p role="status">{message || 'Loading registrations…'}</p>;
  const s = summary(rows);
  const ref = climbRef(climbId, climb);
  const tab = climbTab(params.get('tab'), recordStatus(climb) === 'completed');
  return (
    <>
      <AdminStats items={[['Confirmed', String(s.confirmed)], ['Pending', String(s.pending)], ['Waitlisted', String(s.waitlisted)], ['Cancelled', String(s.cancelled)], ['To review', String(s.toReview), s.toReview > 0], ['Recorded', peso(s.collected)]]} />
      <div className="editor-actions">
        <button type="button" className="btn" aria-describedby="climb-export-notice" disabled={!rows.length} onClick={() => downloadCsv(ref.title, toCsv(rows))}>Download confidential CSV</button>
        <Link className="btn" to={`/admin/climbs/${climbId}/sheet`}>Print climb-day sheet</Link>
        <EditClimb id={climbId} title={ref.title} />
        <Link className="btn" to={`/climbs/${climbId}`}>View page</Link>
      </div>
      <p id="climb-export-notice" className="climb-muted">For authorized internal use only. This CSV contains personal, health and payment details; it is not an LGU manifest.</p>
      <nav className="admin-tabs climb-tabs" aria-label="Climb sections">
        {CLIMB_TABS.map((t) => <Link key={t.id} className={`chip${t.id === tab ? ' is-active' : ''}`} aria-current={t.id === tab ? 'page' : undefined} to={`?tab=${t.id}`} replace>{t.id === 'registrations' ? `${t.label} (${rows.length - s.cancelled})` : t.label}</Link>)}
      </nav>
      {message && <p role="status">{message}</p> /* results of saves on any tab */}
      <div className="climb-tab-body"><TabPanel tab={tab} climbId={climbId} climb={climb} admin={admin} rows={rows} busy={busy} run={run} meetingsStore={meetingsStore} /></div>
    </>
  );
}

function AdminClimb({ id }: { id: string }) {
  const climb = useClimb(id);
  const training = climb === undefined ? undefined : Boolean(climb && isTraining(climb));
  return (
    <>
      <PageHero compact trail={training ? [...climbTrail(true), { to: `/climbs/${id}`, label: climb?.title ?? 'Training page' }] : undefined} here={training ? 'Enrolments' : undefined} eyebrow={training ? 'Training · Enrolments' : 'Admin · Registrations'} title={climb?.title ?? 'Climb'} intro={climb ? [climb.dates, climb.location].filter(Boolean).join(' · ') : ''} image="/images/page-surveys.webp" />
      <main><section className="section page-section"><div className="shell">
        <ClimbManagerGate training={training}>{(manager) => (
          <>
            <Registrations climbId={id} climb={climb} admin={manager} />
            {runsClimbs(manager) && <p><Link className="btn" to="/admin/registrations">All registrations →</Link></p>}
          </>
        )}</ClimbManagerGate>
      </div></section></main>
    </>
  );
}

// /admin/climbs/:id: one climb's registrations, payments, walk-ins, CSV.
export default function AdminClimbPage() {
  const { id = '' } = useParams();
  return <AdminClimb key={id} id={id} />;
}
