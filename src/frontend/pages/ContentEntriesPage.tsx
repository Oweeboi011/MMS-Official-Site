import { useCallback, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import AccountTabs from '../components/AccountTabs';
import ContentEntryForm from '../components/admin/ContentEntryForm';
import DataTable from '../components/DataTable';
import { useAdminList } from '../components/admin/useAdminList';
import PageHero from '../components/PageHero';
import SignInForm from '../components/SignInForm';
import { STATUS_LABEL, draftFromLink, entryActions, entrySummary, type Entry } from '../data/contentEntries';
import { CONTENT_PAGES, hasContentRights, isContentReviewer, rightsFor } from '../data/contentRights';
import { ENTRY_LIMIT, loadEntries, removeEntry, reviewEntry, saveEntry } from '../services/contentEntries';
import type { Account } from '../services/auth';
import { uploadPoster } from '../services/uploads';
import { useAccount } from '../services/useAccount';

const pageLabel = (page: string) => CONTENT_PAGES.find(([p]) => p === page)?.[1] ?? page;

function Row({ entry, account, busy, canReview, onEdit, run }: { entry: Entry; account: Account; busy: boolean; canReview: boolean; onEdit: () => void; run: (a: () => Promise<void>) => Promise<boolean> }) {
  const person = { role: account.role, groups: account.groups ?? [] };
  const can = entryActions(entry.status, { mine: entry.submittedBy === account.uid, canReview, canPublish: rightsFor(person, entry.page).publish });
  return (
    <tr>
      <th scope="row">{entry.title}{entry.note && <small className="cell-note">Reviewer note: {entry.note}</small>}</th>
      <td>{pageLabel(entry.page)}</td>
      <td>{STATUS_LABEL[entry.status]}</td>
      <td>{entrySummary(entry)}{entry.submittedByName && ` · by ${entry.submittedByName}`}</td>
      <td><div className="editor-actions">
        {can.edit && <button type="button" className="chip" disabled={busy} onClick={onEdit}>Edit</button>}
        {can.publish && <button type="button" className="chip" disabled={busy} onClick={() => void run(() => reviewEntry(account, entry, 'published', canReview))}>Publish</button>}
        {can.reject && <button type="button" className="chip" disabled={busy} onClick={() => { const why = window.prompt('Why is it rejected? The submitter sees this.'); if (why !== null) void run(() => reviewEntry(account, entry, 'rejected', canReview, why)); }}>Reject</button>}
        {can.unpublish && <button type="button" className="chip" disabled={busy} onClick={() => void run(() => reviewEntry(account, entry, 'draft', canReview))}>Unpublish</button>}
        {can.remove && <button type="button" className="chip" disabled={busy} onClick={() => void run(() => removeEntry(entry))}>Delete</button>}
      </div></td>
    </tr>
  );
}

// Opened from a calendar event's "Edit event": that entry, or a new one filled in from a sample event.
function useLinkedEntry(rows: Entry[] | null | undefined) {
  const [params, setParams] = useSearchParams();
  const [link, setLink] = useState(() => ({ id: params.get('edit'), draft: draftFromLink(params) }));
  const linked = link.id ? rows?.find((e) => e.id === link.id) : undefined;
  const open: Entry | 'new' | null = linked ?? (link.draft && rows ? 'new' : null);
  const clear = () => { setLink({ id: null, draft: null }); setParams({}, { replace: true }); };
  return { open, draft: link.draft, clear };
}

function ListNotes({ message, canReview, rows }: { message: string; canReview: boolean; rows: Entry[] }) {
  const waiting = rows.filter((e) => e.status === 'pending').length;
  return (
    <>
      {message && <p role="status">{message}</p>}
      {canReview && <p className="climb-muted">{waiting === 0 ? 'Nothing is waiting for review.' : `${waiting} waiting for review.`}</p>}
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
  const link = useLinkedEntry(rows);
  const open = editing ?? link.open;
  const close = () => { setEditing(null); link.clear(); };
  if (!rows) return <p role="status">{message || 'Loading…'}</p>;
  return (
    <>
      {open ? (
        <ContentEntryForm person={person} entry={open === 'new' ? undefined : open} draft={open === 'new' ? link.draft : null} busy={busy} onCancel={close} onUpload={(file) => uploadPoster(account.uid, file)}
          onSave={(input) => run(() => saveEntry(account, input, canReview))} />
      ) : (
        <p><button type="button" className="btn btn-primary" onClick={() => setEditing('new')}>New entry</button></p>
      )}
      <ListNotes message={message} canReview={canReview} rows={rows} />
      {rows.length === 0 ? <p>No entries yet.</p> : (
        <DataTable caption="Your page content entries" head={['Entry', 'Page', 'Status', 'Details', 'Actions']}>
          {rows.map((e) => <Row key={e.id} entry={e} account={account} busy={busy} canReview={canReview} onEdit={() => setEditing(e)} run={run} />)}
        </DataTable>
      )}
      <p className="climb-muted">Published entries show on the public pages. Drafts and entries waiting for review are seen only by you and the reviewers (admins, BOT and ExeCom).</p>
    </>
  );
}

// ADR 0010: officers with rights submit page data here; reviewers publish it.
export default function ContentEntriesPage() {
  const state = useAccount();
  let body = <p role="status">Checking your sign-in…</p>;
  if (state.status === 'signedIn') {
    body = hasContentRights({ role: state.account.role, groups: state.account.groups ?? [] })
      ? <Entries account={state.account} />
      : <p>Your account doesn’t have content rights yet. Ask an admin to add you to BOT, ExeCom or TCom.</p>;
  } else if (state.status !== 'loading') body = <><p>Sign in to submit page content.</p><SignInForm /></>;
  return (
    <>
      <PageHero compact eyebrow="Account" title="Page content" intro="Submit and publish the data behind the public pages." image="/images/page-open-climbs.webp" />
      <main><section className="section page-section"><div className="shell register-shell"><AccountTabs />{body}</div></section></main>
    </>
  );
}
