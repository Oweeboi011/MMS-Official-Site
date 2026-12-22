import BadgedAvatar from '../components/members/BadgedAvatar';
import ShowMore, { useShowMore } from '../components/ShowMore';
import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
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
import { DIRECTORY_SORTS, readDirectoryState, sortDirectory, writeDirectoryState, type DirectoryState, type DirectorySort } from '../data/memberDirectoryView';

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
  return (
    <details className="register-section" open>
    <summary><strong>Leaderboards</strong></summary>
    <div className="admin-filterbar">
      <label htmlFor="lb-period">Period</label>
      <select id="lb-period" value={period} onChange={(e) => setPeriod(e.target.value as Period)}>{PERIODS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
    </div>
    <div className="leaderboards">
      {leaderboards(rows, BOARD_SIZE, periodStart(period, now)).map((b) => (
        <section key={b.title} className="leaderboard" aria-label={b.title}>
          <h2>{b.title}</h2>
          {b.leaders.length ? (
            <ol>{b.leaders.map((l) => <li key={l.uid}>{b.team ? <BatchMark id={l.uid} name={l.name} /> : <BadgedAvatar uid={l.uid} name={l.name} badge={badge(l.uid)} />}{b.team ? <strong>{l.name}</strong> : <Link to={profilePath(l.uid)}>{l.name}</Link>}<span className="climb-muted">{l.label}</span></li>)}</ol>
          ) : <p className="climb-muted">No one yet.</p>}
        </section>
      ))}
    </div>
    </details>
  );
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
              <th scope="row"><span className="person-cell"><BadgedAvatar uid={r.uid} name={r.name} badge={roleBadge(r)} /><span className="user-cell"><Link to={{ pathname: profilePath(r.uid), search }}>{r.name}</Link>{r.nickname && <small> “{r.nickname}”</small>}{emails && <><br /><small>{r.email}</small></>}{r.missing.length > 0 && <><br /><small className="dupe-tag">⚠ Missing: {r.missing.join(', ')}</small></>}{r.dupe && <><br /><small className="dupe-tag">⚠ Possible duplicate: {r.dupe}</small></>}{disabled.has(r.uid) && <><br /><small className="dupe-tag">⚠ Sign-in disabled</small></>}</span></span></th>
              <td data-label="Site role">{r.role}</td>
              <td data-label="Committee">{r.committee}{r.posts.length > 0 && <><br /><small>{r.posts.join('; ')}</small></>}</td>
              <td data-label="Stage">{r.stage}</td><td data-label="Batch">{r.batch}{r.memberNo && <><br /><small>No. {r.memberNo}</small></>}</td><td data-label="Experience">{r.experience}</td>
              <td data-label="Climbs joined">{r.joined.length}{lastClimb(r) && <><br /><small>Last: {lastClimb(r)}</small></>}</td><td data-label="Climbs led">{r.officerOn.length}</td><td data-label="Training">{r.trained.length}</td><td data-label="Talks">{r.speaker.length}</td>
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

const stageTiles = (rows: FullRow[]): [string, string][] => STAGES.map(([, s]) => [s, String(rows.filter((r) => r.member && r.stage === s).length)]);

// The export holds emails and membership data, so it is logged for the DPO (logAudit is best effort).
function exportCsv(rows: FullRow[]) {
  downloadCsv('members', directoryCsv(rows));
  void logAudit({ action: 'members exported', targetType: 'user', targetId: 'members', targetLabel: 'Members CSV', details: `${rows.length} rows` });
}

function Directory({ uid }: { uid?: string }) {
  const { rows, capped, error } = useMemberDirectory(true);
  const boardNote = usePublishBoards(rows, capped);
  const signIns = useSignIns(rows);
  const disabled = new Set([...signIns.values()].filter((i) => i.disabled).map((i) => i.uid));
  const navigate = useNavigate();
  const { search } = useLocation();
  const [params, setParams] = useSearchParams();
  const { text, view, batch, stage, sort } = readDirectoryState(params, VIEW_KEYS);
  const set = (patch: Partial<DirectoryState>) => setParams(writeDirectoryState({ text, view, batch, stage, sort, ...patch }), { replace: true });
  const [emails, setEmails] = useState(false); // hidden by default, for screen sharing
  if (error) return <p role="alert">Couldn’t load: {error}</p>;
  if (!rows) return <p role="status">Loading members…</p>;
  const shown = sortDirectory(filterDirectory(rows, { text, view, batch, stage }), sort);
  const choices = directoryChoices(rows);
  return (
    <>
      {capped && <p role="note" className="climb-notice">More records than this page reads at once: some counts may be short.</p>}
      {boardNote && <p role="alert" className="field-error">{boardNote}</p>}
      <AdminStats items={[['Accounts', String(rows.length)], ['MMS members', String(rows.filter((r) => r.member).length)], ['Active members', String(rows.filter((r) => r.member && r.active).length)], ['Led a climb', String(rows.filter((r) => r.officerOn.length).length)], ['Gave a talk', String(rows.filter((r) => r.speaker.length).length)], ['Missing details', String(rows.filter((r) => r.missing.length).length), rows.some((r) => r.missing.length > 0)], ...stageTiles(rows)]} />
      <Leaderboards rows={rows} />
      <BatchSummary rows={rows} onPick={(b) => set({ batch: b, view: 'members' })} />
      <div className="admin-filterbar">
        <div className="editor-field filter-wide"><label htmlFor="dir-search">Search name, nickname, email, batch, membership no. or post</label><input id="dir-search" type="search" value={text} onChange={(e) => set({ text: e.target.value })} /></div>
        <div className="editor-field"><label htmlFor="dir-view">Show</label>
          <select id="dir-view" value={view} onChange={(e) => set({ view: e.target.value as DirectoryView })}>{VIEWS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        </div>
        <Choice id="dir-batch" label="Batch" value={batch} options={choices.batches} onChange={(v) => set({ batch: v })} />
        <Choice id="dir-stage" label="Stage" value={stage} options={choices.stages} onChange={(v) => set({ stage: v })} />
        <div className="editor-field"><label htmlFor="dir-sort">Sort by</label>
          <select id="dir-sort" value={sort} onChange={(e) => set({ sort: e.target.value as DirectorySort })}>{DIRECTORY_SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        </div>
        <label className="consent-check"><input type="checkbox" checked={emails} onChange={(e) => setEmails(e.target.checked)} /> Show emails</label>
        <div className="filter-actions"><button type="button" className="btn" disabled={!shown.length} onClick={() => exportCsv(shown)}>Download CSV ({shown.length})</button></div>
      </div>
      <Table rows={shown} emails={emails} search={search} disabled={disabled} />
      {uid && <ProfileModal row={rows.find((r) => r.uid === uid)} admin onClose={() => navigate({ pathname: '/admin/members', search })} />}
      <p className="climb-muted">Click a name for their profile. Climbs joined = confirmed climbs that are over, no-shows left out, plus climbs they led. Climbs led = climbs listing them as an officer with their account linked. Training = BMCM sessions TCom ticked as attended. Talks = events listing them as a speaker by account. Organization posts come from MMS roles linked to the account (Admin → Users), including batch officers. Experience is what they chose on My details. Active = a climb joined or led, training attended or talk given in the last 12 months. Imported, never signed in = accounts made from the directory with a placeholder email; add their real email in Admin → Users. Missing details = name, a real email, account type, and for members stage, batch and (full-fledged) membership number; fill them in Admin → Users.</p>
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
