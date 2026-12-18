import { useEffect, useState } from 'react';
import { accountNames } from '../../services/eventParticipants';
import { listUsers } from '../../services/users';

export type Choice = { uid: string; name: string; email: string };

let shared: Promise<Choice[]> | null = null; // one load for every row of the table
// Officers who aren't admins can't read users/: names only, from listAccountNames.
const load = (): Promise<Choice[]> => listUsers().catch(() => accountNames().then((l) => l.map((a) => ({ uid: a.uid, name: a.name, email: '' }))));
export const accounts = () => (shared ??= load().then((list) => list.sort((a, b) => (a.name || a.email).localeCompare(b.name || b.email)), (error: unknown) => { shared = null; throw error; }));

// Picks a site account (admins and officers; stores its uid), e.g. which account a climb officer is, for their photo.
// onChange also gets the picked account's name ('' for none), so a row can fill it in.
export default function AccountSelect({ id, label, value, disabled, onChange }: { id?: string; label: string; value: string; disabled: boolean; onChange: (uid: string, name: string) => void }) {
  const [list, setList] = useState<Choice[] | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    let live = true;
    accounts().then((l) => { if (live) setList(l); }, () => { if (live) setError(true); });
    return () => { live = false; };
  }, []);
  return (
    <><select id={id} aria-label={label} value={value} disabled={disabled || !list} onChange={(e) => onChange(e.target.value, list?.find((u) => u.uid === e.target.value)?.name ?? '')}>
      <option value="">{list ? 'No account' : 'Loading…'}</option>
      {value && list && !list.some((u) => u.uid === value) && <option value={value}>Unknown account</option>}
      {list?.map((u) => <option key={u.uid} value={u.uid}>{u.name && u.email ? `${u.name} (${u.email})` : u.name || u.email}</option>)}
    </select>
    {error && <span role="alert">Could not load accounts. Try again.</span>}
    {value && list?.some((u) => u.uid === value && !u.name) && <span role="alert">Add a name to this account first.</span>}</>
  );
}
