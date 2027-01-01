import BadgedAvatar from '../components/members/BadgedAvatar';
import ShowMore, { useShowMore } from '../components/ShowMore';
import { useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import AddressSearchInput from '../components/AddressSearchInput';
import AccountFlags from '../components/admin/AccountFlags';
import AdminStats from '../components/admin/AdminStats';
import BatchSummary from '../components/admin/BatchSummary';
import { AdminGate } from '../components/admin/RegistrationTable';
import BatchMark from '../components/BatchMark';
import ProfileModal from '../components/members/ProfileModal';
import PageHero from '../components/PageHero';
import { directoryChoices, directoryCsv, filterDirectory, lastClimb, profilePath, roleBadge, type DirectoryView, type FullRow } from '../data/memberDirectory';
import { BOARD_SIZE, boardPeople, boardsByPeriod, leaderboards, periodStart, PERIODS, type Period } from '../data/memberLeaderboard';
import { publishBoards } from '../services/memberBoards';
import { downloadCsv } from '../lib/download';
import { logAudit } from '../services/auditLog';
import { STAGES } from '../data/membership';
import { useMemberDirectory } from '../services/useMemberDirectory';
import { useSignIns } from '../services/useSignIns';
import { DEFAULTS, DIRECTORY_SORTS, readDirectoryState, sortDirectory, writeDirectoryState, type DirectoryState, type DirectorySort } from '../data/memberDirectoryView';

const VIEWS: [DirectoryView, string][] = [['all', 'All accounts'], ['active', 'Active (last 12 months)'], ['members', 'MMS members'], ['committee', 'Committees and organization posts'], ['officers', 'Climb officers'], ['speakers', 'Training speakers'], ['trainees', 'Attended training'], ['missing', 'Missing details'], ['placeholder', 'Imported, never signed in'], ['dupes', 'Possible duplicates']];
const VIEW_KEYS = VIEWS.map(([v]) => v);

// Keeps the members' Leaderboards page current: once per visit, when every record loaded.
function usePublishBoards(rows: FullRow[] | null, capped: boolean) {
  const [note, setNote] = useState('');
  useEffect(() => {
    if (!rows?.length || capped) return;
    const periods = boardsByPeriod(rows, new Date());
    publishBoards(periods, boardPeople(rows, periods)).catch((e: Error) => setNote(`Members' leaderboards not updated: ${e.message}`));
  }, [rows, capped]);
  return note;
}

function Leaderboards({ rows }: { rows: FullRow[] }) {
  const [period, setPeriod] = useState<Period>('all');
  const [now] = useState(() => new Date());
  const byUid = new Map(rows.map((r) => [r.uid, r]));
  const badge = (uid: string) => { const r = byUid.get(uid); return r ? roleBadge(r) : null; };
  const boards = leaderboards(rows, BOARD_SIZE, periodStart(period, now));
  const empty = boards.filter((b) => !b.leaders.length).map((b) => b.title);
  return (
    <details className="register-section">
      <summary><strong>Leaderboards</strong> · {boards.length}</summary>
      <div className="editor-field">
        <label htmlFor="lb-period">Period</label>
        <select id="lb-period" value={period} onChange={(e) => setPeriod(e.target.value as Period)}>{PERIODS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
      </div>
      <div className="leaderboards">
        {boards.filter((b) => b.leaders.length).map((b) => (
          <section key={b.title} className="leaderboard" aria-label={b.title}>
            <h2>{b.title}</h2>
            <ol>{b.leaders.map((l) => <li key={l.uid}>{b.team ? <BatchMark id={l.uid} name={l.name} /> : <BadgedAvatar uid={l.uid} name={l.name} badge={badge(l.uid)} />}{b.team ? <strong>{l.name}</strong> : <Link to={profilePath(l.uid)}>{l.name}</Link>}<span className="climb-muted">{l.label}</span></li>)}</ol>
          </section>
        ))}
      </div>
      {empty.length > 0 && <p className="climb-muted">No one yet: {empty.join(', ')}.</p>}
    </details>
  );
}

// Phones show each row as a card and skip what is empty.
function Cell({ label, value, note }: { label: string; value: string | number; note?: ReactNode }) {
  return <td data-label={label} data-empty={(!note && (value === '—' || value === 0)) || undefined}>{value}{note && <><br /><small>{note}</small></>}</td>;
}

function Table({ rows, emails, search, disabled }: { rows: FullRow[]; emails: boolean; search: string; disabled: Set<string> }) {
  const page = useShowMore();
  return (
    <>
    <div className="admin-table card-table">
      <table>
        <caption className="sr-only">Members with their committee, batch, climbs, training and talks</caption>
        <thead><tr>{['Name', 'Site role', 'Committee', 'Stage', 'Batch', 'Experience', 'Climbs joined', 'Climbs led', 'Training', 'Talks'].map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
        <tbody>
          {rows.slice(0, page.limit).map((r) => (
            <tr key={r.uid}>
              <th scope="row"><span className="person-cell"><BadgedAvatar uid={r.uid} name={r.name} badge={roleBadge(r)} /><span className="user-cell"><Link to={{ pathname: profilePath(r.uid), search }}>{r.name}</Link>{r.nickname && <small> “{r.nickname}”</small>}{emails && <small>{r.email}</small>}<AccountFlags disabled={disabled.has(r.uid)} dupe={emails ? r.dupe : r.dupe && 'see Accounts and roles' /* names an email */} missing={r.missing} /></span></span></th>
              <Cell label="Site role" value={r.role} />
              <Cell label="Committee" value={r.committee} note={r.posts.join('; ')} />
              <Cell label="Stage" value={r.stage} />
              <Cell label="Batch" value={r.batch} note={r.memberNo && <span style={{ whiteSpace: 'nowrap' }}>No. {r.memberNo}</span>} />
              <Cell label="Experience" value={r.experience} />
              <Cell label="Climbs joined" value={r.joined.length} note={lastClimb(r) && `Last: ${lastClimb(r)}`} />
              <Cell label="Climbs led" value={r.officerOn.length} />
              <Cell label="Training" value={r.trained.length} />
              <Cell label="Talks" value={r.speaker.length} />
            </tr>
          ))}
        </tbody>
      </table>
    </div>
    <ShowMore shown={Math.min(page.limit, rows.length)} total={rows.length} onMore={page.more} />
    </>
  );
}

function Choice({ id, label, value, options, onChange }: { id: string; label: string; value: string; options: string[]; onChange: (v: string) => void }) {
  return (
    <div className="editor-field"><label htmlFor={id}>{label}</label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)}><option value="">Any</option>{options.map((o) => <option key={o} value={o}>{o}</option>)}</select>
    </div>
  );
}

// Each number opens the list behind it.
type Tile = [string, string, boolean, string];
function tiles(rows: FullRow[]): Tile[] {
  const tile = (label: string, patch: Partial<DirectoryState>, count: (r: FullRow) => boolean, alert = false): Tile => {
    const n = rows.filter(count).length;
    return [label, String(n), alert && n > 0, `?${writeDirectoryState({ ...DEFAULTS, ...patch })}`];
  };
  return [
    tile('Accounts', {}, () => true), tile('MMS members', { view: 'members' }, (r) => r.member), tile('Active, 12 months', { view: 'active' }, (r) => r.active),
    tile('Led a climb', { view: 'officers' }, (r) => r.officerOn.length > 0), tile('Gave a talk', { view: 'speakers' }, (r) => r.speaker.length > 0),
    ...STAGES.map(([, s]) => tile(s, { view: 'members', stage: s }, (r) => r.member && r.stage === s)),
    tile('Missing details', { view: 'missing' }, (r) => r.missing.length > 0, true),
  ];
}

// The export holds emails and membership data, so it is logged for the DPO (logAudit is best effort).
function exportCsv(rows: FullRow[]) {
  downloadCsv('members', directoryCsv(rows));
  void logAudit({ action: 'members exported', targetType: 'user', targetId: 'members', targetLabel: 'Members CSV', details: `${rows.length} rows` });
}

function Directory({ uid }: { uid?: string }) {
  const { rows, capped, error } = useMemberDirectory(true);
  const boardNote = usePublishBoards(rows, capped);
  const { signIns } = useSignIns(rows);
  const disabled = new Set([...signIns.values()].filter((i) => i.disabled).map((i) => i.uid));
  const navigate = useNavigate();
  const { search } = useLocation();
  const [params, setParams] = useSearchParams();
  const { text, view, batch, stage, sort } = readDirectoryState(params, VIEW_KEYS);
  const set = (patch: Partial<DirectoryState>) => setParams(writeDirectoryState({ text, view, batch, stage, sort, ...patch }), { replace: true, state: { keepScroll: true } });
  const [emails, setEmails] = useState(false); // hidden by default, for screen sharing
  if (error) return <p role="alert">Couldn’t load: {error}</p>;
  if (!rows) return <p role="status">Loading members…</p>;
  const shown = sortDirectory(filterDirectory(rows, { text, view, batch, stage }), sort);
  const choices = directoryChoices(rows);
  return (
    <>
      {capped && <p role="note" className="climb-notice">More records than this page reads at once: some counts may be short.</p>}
      {boardNote && <p role="alert" className="field-error">{boardNote}</p>}
      <AdminStats items={tiles(rows)} />
      <BatchSummary rows={rows} onPick={(b) => set({ batch: b, view: 'members' })} />
      <Leaderboards rows={rows} />
      <div className="admin-filterbar">
        <div className="editor-field filter-wide"><label htmlFor="dir-search">Search</label><AddressSearchInput id="dir-search" placeholder="Name, email, batch, membership no. or post" value={text} onChange={(t) => set({ text: t })} /></div>
        <div className="editor-field"><label htmlFor="dir-view">Show</label>
          <select id="dir-view" value={view} onChange={(e) => set({ view: e.target.value as DirectoryView })}>{VIEWS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        </div>
        <Choice id="dir-batch" label="Batch" value={batch} options={choices.batches} onChange={(v) => set({ batch: v })} />
        <Choice id="dir-stage" label="Stage" value={stage} options={choices.stages} onChange={(v) => set({ stage: v })} />
        <div className="editor-field"><label htmlFor="dir-sort">Sort by</label>
          <select id="dir-sort" value={sort} onChange={(e) => set({ sort: e.target.value as DirectorySort })}>{DIRECTORY_SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        </div>
        <div className="filter-actions"><button type="button" className="btn" onClick={() => setEmails(!emails)}>{emails ? 'Hide emails' : 'Show emails'}</button><button type="button" className="btn" disabled={!shown.length} onClick={() => exportCsv(shown)}>Download CSV ({shown.length})</button></div>
      </div>
      {shown.length === 0 && <p role="status">No one matches. Clear the search or show All accounts.</p>}
      <Table rows={shown} emails={emails} search={search} disabled={disabled} />
      {uid && <ProfileModal row={rows.find((r) => r.uid === uid)} admin onClose={() => navigate({ pathname: '/admin/members', search })} />}
      <details className="register-section"><summary><strong>How these are counted</strong></summary><p className="climb-muted">Click a name for their profile. Climbs joined = confirmed climbs that are over, no-shows left out, plus climbs they led. Climbs led = climbs listing them as an officer with their account linked. Training = BMCM sessions TCom ticked as attended. Talks = events listing them as a speaker by account. Organization posts come from MMS roles linked to the account (Admin → Users), including batch officers. Experience is what they chose on My details. Active = a climb joined or led, training attended or talk given in the last 12 months. Imported, never signed in = accounts made from the directory with a placeholder email; add their real email in Admin → Users. Missing details = name, a real email, account type, and for members stage, batch and (full-fledged) membership number; fill them in Admin → Users.</p></details>
    </>
  );
}

// Owner ask 2026-12-03 and 12-05: everyone with role, committee, batch, climbs, training and talks; leaderboards.
// /admin/members/<uid> opens that profile in a modal over the list (owner ask 2026-12-17).
export default function AdminMembersPage() {
  const { uid } = useParams();
  return (
    <>
      <PageHero compact eyebrow="Admin" title="Members" intro="Everyone with their committee, batch, climbs, training and talks, and who leads the boards." image="/images/page-surveys.webp" />
      <main><section className="section page-section"><div className="shell">
        <AdminGate>{() => <Directory uid={uid} />}</AdminGate>
      </div></section></main>
    </>
  );
}
