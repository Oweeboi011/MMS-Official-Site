import { useCallback, useState } from 'react';
import ContentEntryForm from '../components/admin/ContentEntryForm';
import ConfirmForm from '../components/ConfirmForm';
import DataTable from '../components/DataTable';
import ModalButton from '../components/ModalButton';
import { useAdminList } from '../components/admin/useAdminList';
import PageHero from '../components/PageHero';
import SignInForm from '../components/SignInForm';
import { STATUS_LABEL, entryActions, entrySummary, type Entry } from '../data/contentEntries';
import { eventDraft } from '../data/eventDraft';
import { samplesLeft } from '../data/entryBlocks';
import { PLANNED_EVENTS } from '../data/plannedEvents';
import { CONTENT_PAGES, hasContentRights, isContentReviewer, rightsFor } from '../data/contentRights';
import { ENTRY_LIMIT, loadEntries, loadEntry, removeEntry, reviewEntry, saveEntry } from '../services/contentEntries';
import type { Account } from '../services/auth';
import { forgetPublicData } from '../services/publicData';
import { uploadPoster } from '../services/uploads';
import { useAccount } from '../services/useAccount';
import ConfirmButton from '../components/ConfirmButton';

const pageLabel = (page: string) => CONTENT_PAGES.find(([p]) => p === page)?.[1] ?? page;

type Run = (a: () => Promise<void>) => Promise<boolean>;

function RejectForm({ id, busy, run, close, reject }: { id: string; busy: boolean; run: Run; close: () => void; reject: (why: string) => Promise<void> }) {
  const [why, setWhy] = useState('');
  return (
    <ConfirmForm label="Reject entry" busy={busy} run={run} action={() => reject(why)} close={close}>
      <div className="editor-field"><label htmlFor={`why-${id}`}>Why is it rejected? The submitter sees this.</label><textarea id={`why-${id}`} rows={3} maxLength={500} value={why} onChange={(e) => setWhy(e.target.value)} /></div>
    </ConfirmForm>
  );
}

const mayPublish = (a: Account, page: Entry['page']) => rightsFor({ role: a.role, groups: a.groups ?? [] }, page).publish;

function Row({ entry, account, busy, editing, canReview, onEdit, run }: { entry: Entry; account: Account; busy: boolean; editing: boolean; canReview: boolean; onEdit: () => void; run: (a: () => Promise<void>) => Promise<boolean> }) {
  const can = entryActions(entry.status, { mine: entry.submittedBy === account.uid, canReview, canPublish: mayPublish(account, entry.page) });
  return (
    <tr>
      <th scope="row">{entry.title}{entry.note && <small className="cell-note">Reviewer note: {entry.note}</small>}</th>
      <td>{pageLabel(entry.page)}</td>
      <td>{STATUS_LABEL[entry.status]}</td>
      <td>{entrySummary(entry)}{entry.submittedByName && ` · by ${entry.submittedByName}`}</td>
      <td><div className="editor-actions row-actions">
        {can.edit && <button type="button" className="chip" disabled={busy || editing} onClick={onEdit}>Edit</button>}
        {can.publish && <button type="button" className="chip" disabled={busy} onClick={() => void run(() => reviewEntry(account, entry, 'published', canReview))}>Publish</button>}
        {can.reject && <ModalButton label="Reject" title={`Reject ${entry.title}?`} disabled={busy} busy={busy}>{(close) => <RejectForm id={entry.id} busy={busy} run={run} close={close} reject={(why) => reviewEntry(account, entry, 'rejected', canReview, why)} />}</ModalButton>}
        {can.unpublish && <ConfirmButton label="Unpublish" title={`Unpublish ${entry.title}?`} confirm="Take it off the site" keep="Keep it public" disabled={busy} run={run} action={() => reviewEntry(account, entry, 'draft', canReview)}><p>Visitors stop seeing it on {pageLabel(entry.page)}. Nothing is deleted: publish it again any time.</p></ConfirmButton>}
        {can.remove && <ModalButton label="Delete" title={`Delete ${entry.title}?`} disabled={busy} busy={busy}>{(close) => (
          <ConfirmForm label="Delete entry" keep="Keep entry" busy={busy} run={run} action={() => removeEntry(entry)} close={close}>
            <p>This removes the {pageLabel(entry.page)} entry for good. It can’t be undone.</p>
          </ConfirmForm>
        )}</ModalButton>}
      </div></td>
    </tr>
  );
}

// Reviewers turn the planned (sample) calendar into real entries in one go, so each event can be edited from its modal.
function PublishPlanned({ account, rows, busy, run }: { account: Account; rows: Entry[]; busy: boolean; run: (a: () => Promise<void>) => Promise<boolean> }) {
  if (rows.length >= ENTRY_LIMIT) return <p role="note">Planned events cannot be published in bulk while the entry list is incomplete. Ask an admin to review them individually.</p>;
  const existing = rows.filter((e) => e.page === 'calendar').map((e) => ({
    start: e.data.date ?? '', end: e.data.endDate, title: e.title, rosterId: e.data.rosterId, course: e.data.course,
  }));
  const unmatched = samplesLeft(PLANNED_EVENTS, existing);
  const ambiguous = unmatched.filter((event) => existing.some((entry) =>
    event.start === entry.start || event.title.trim().toLowerCase() === entry.title.trim().toLowerCase()));
  const left = unmatched.filter((event) => !ambiguous.includes(event));
  if (!left.length && !ambiguous.length) return null;
  const publishAll = async () => {
    for (const event of left) await saveEntry(account, { ...eventDraft(event), status: 'published' }, true);
    forgetPublicData();
  };
  return (
    <p className="editor-actions">
      {left.length > 0 && <button type="button" className="btn" disabled={busy} onClick={() => void run(publishAll)}>Publish the {left.length} planned calendar events</button>}
      {left.length > 0 && <span className="climb-muted">Makes each sample event a real entry you can edit.</span>}
      {ambiguous.length > 0 && <span role="note">{ambiguous.length} planned event(s) resemble existing entries and need review before publishing.</span>}
    </p>
  );
}

function ListNotes({ message, canReview, rows }: { message: string; canReview: boolean; rows: Entry[] }) {
  const waiting = rows.filter((e) => e.status === 'pending').length;
  return (
    <>
      {message && <p role="status">{message}</p>}
      {canReview && waiting > 0 && <p className="climb-muted">{waiting} waiting for review.</p>}
      {rows.length >= ENTRY_LIMIT && <p className="climb-notice" role="note">Showing the first {ENTRY_LIMIT} entries; some are not listed.</p>}
    </>
  );
}

function Entries({ account }: { account: Account }) {
  const person = { role: account.role, groups: account.groups ?? [] };
  const canReview = isContentReviewer(person);
  const load = useCallback(() => loadEntries(account, canReview), [account, canReview]);
  const { rows, message, busy, run } = useAdminList(load);
  const [editing, setEditing] = useState<Entry | 'new' | null>(null);
  const [opening, setOpening] = useState(false);
  const [openError, setOpenError] = useState('');
  const open = editing;
  const close = () => setEditing(null);
  const edit = async (entry: Entry) => {
    setOpenError('');
    setOpening(true);
    try {
      const current = await loadEntry(entry.id, account);
      if (current && entryActions(current.status, { mine: current.submittedBy === account.uid, canReview, canPublish: mayPublish(account, current.page) }).edit) setEditing(current);
      else setOpenError('This entry was removed or can no longer be edited here.');
    } catch (e) {
      setOpenError(`Could not open this entry: ${e instanceof Error ? e.message : 'Try again.'}`);
    } finally {
      setOpening(false);
    }
  };
  if (!rows) return <p role="status">{message || 'Loading…'}</p>;
  return (
    <>
      {open ? (
        <ContentEntryForm person={person} entry={open === 'new' ? undefined : open} busy={busy} onCancel={close} onUpload={(file, p) => uploadPoster(account.uid, file, p)}
          onSave={(input) => run(() => saveEntry(account, input, canReview))} />
      ) : (
        <p><button type="button" className="btn btn-primary" disabled={opening} onClick={() => setEditing('new')}>New entry</button></p>
      )}
      {opening && <p role="status">Opening entry…</p>}
      {openError && <p role="alert">{openError}</p>}
      {canReview && <PublishPlanned account={account} rows={rows} busy={busy || opening} run={run} />}
      <ListNotes message={message} canReview={canReview} rows={rows} />
      {rows.length === 0 ? <p>No entries yet.</p> : (
        <DataTable caption="Your page content entries" head={['Entry', 'Page', 'Status', 'Details', 'Actions']}>
          {rows.map((e) => <Row key={e.id} entry={e} account={account} busy={busy || opening} editing={Boolean(open)} canReview={canReview} onEdit={() => void edit(e)} run={run} />)}
        </DataTable>
      )}
      <p className="climb-muted">Publish puts your changes on the public page. Only published entries show there; Unpublish takes one off without deleting it.</p>
    </>
  );
}

// ADR 0010: officers with rights publish page data here.
export default function ContentEntriesPage() {
  const state = useAccount();
  let body = <p role="status">Checking your sign-in…</p>;
  if (state.status === 'signedIn') {
    body = hasContentRights({ role: state.account.role, groups: state.account.groups ?? [] })
      ? <Entries account={state.account} />
      : <p>Your account doesn’t have content rights yet. Ask an admin to add you to BOT, ExeCom or TCom.</p>;
  } else if (state.status !== 'loading') body = <><p>Sign in to edit page content.</p><SignInForm /></>;
  return (
    <>
      <PageHero compact eyebrow="Officers" title="Page content" intro="Edit and publish the data behind the public pages." image="/images/page-open-climbs.webp" />
      <main><section className="section page-section"><div className="shell register-shell">{body}</div></section></main>
    </>
  );
}
