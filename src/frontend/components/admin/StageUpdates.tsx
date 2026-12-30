import { useEffect, useState } from 'react';
import { membershipLabel, NO_MEMBERSHIP, type Membership } from '../../data/membership';
import { stageChange } from '../../data/trainingStage';
import type { TraineeRow } from '../../data/traineeTracker';
import { loadUser, setMembership } from '../../services/users';
import ConfirmButton from '../ConfirmButton';

type Accounts = Record<string, Membership>;

function useAccounts(rows: TraineeRow[]) {
  const [accounts, setAccounts] = useState<Accounts | null>(null);
  const [error, setError] = useState('');
  const uids = [...new Set(rows.map((r) => r.uid).filter(Boolean))].sort().join('|');
  useEffect(() => {
    let live = true;
    Promise.all((uids ? uids.split('|') : []).map(loadUser)).then(
      (users) => { if (live) { setAccounts(Object.fromEntries(users.flatMap((u) => (u ? [[u.uid, u.membership ?? NO_MEMBERSHIP]] : [])))); setError(''); } },
      () => { if (live) setError('Couldn’t check the membership stages. Reload the page to try again.'); },
    );
    return () => { live = false; };
  }, [uids]);
  return { accounts, error, changed: (uid: string, m: Membership) => setAccounts((a) => ({ ...a, [uid]: m })) };
}

function Updates({ rows, year }: { rows: TraineeRow[]; year: string }) {
  const { accounts, error, changed } = useAccounts(rows);
  // Read again first: another admin may have changed the account since this page opened.
  const update = async (row: TraineeRow, next: Membership) => {
    const fresh = (await loadUser(row.uid))?.membership ?? NO_MEMBERSHIP;
    if (JSON.stringify(stageChange(row, year, fresh, new Date())) !== JSON.stringify(next)) {
      throw new Error('This account changed since the page opened. Reload the page to see it.');
    }
    await setMembership(row.uid, next, row.name);
    changed(row.uid, next);
  };
  if (error) return <p role="alert">{error}</p>;
  if (!accounts) return <p role="status">Checking membership stages…</p>;
  const due = rows.flatMap((row) => {
    const now = accounts[row.uid];
    const next = now && stageChange(row, year, now, new Date());
    return next ? [{ row, now, next }] : [];
  });
  return (
    <section className="register-section" aria-label="Membership stage">
      <h2>Membership stage</h2>
      <p className="climb-muted">Trainee until graduated, then Probationary; Full-fledged once also inducted and the oath is taken. If a suggestion looks wrong, correct the person’s attendance or Graduated tick first. Moving someone down is done in User accounts.</p>
      {due.length === 0 ? <p>No updates to suggest for this batch.</p> : (
        <div className="table-wrap">
          <table className="data-table">
            <caption>Accounts to update ({due.length})</caption>
            <thead><tr><th scope="col">Name</th><th scope="col">Now</th><th scope="col">By training</th><th scope="col">Action</th></tr></thead>
            <tbody>{due.map(({ row, now, next }) => (
              <tr key={row.key}>
                <th scope="row">{row.name}</th><td>{membershipLabel(now)}</td><td>{membershipLabel(next)}</td>
                <td><ConfirmButton label="Update" name={`Update ${row.name}`} title={`Update ${row.name}’s membership?`} confirm="Yes, update" action={() => update(row, next)}>
                  <p>From <strong>{membershipLabel(now)}</strong> to <strong>{membershipLabel(next)}</strong>. This changes what they can see and join on the site.</p>
                </ConfirmButton></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </section>
  );
}

// Admins (rules): trainees whose training is ahead of their account stage. Nothing changes until an admin confirms.
export default function StageUpdates({ admin, rows, year }: { admin: boolean; rows: TraineeRow[]; year: string }) {
  return admin && rows.length > 0 ? <Updates key={year} rows={rows} year={year} /> : null;
}
