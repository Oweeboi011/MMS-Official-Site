import { useEffect, useState } from 'react';
import type { UserRow } from '../../data/users';
import { listUsers } from '../../services/users';

let shared: Promise<UserRow[]> | null = null; // one load for every row of the table
const accounts = () => (shared ??= listUsers().then((list) => list.sort((a, b) => (a.name || a.email).localeCompare(b.name || b.email))));

// Picks a site account (admins only; stores its uid), e.g. which account a climb officer is, for their photo.
// onChange also gets the picked account's name ('' for none), so a row can fill it in.
export default function AccountSelect({ id, label, value, disabled, onChange }: { id?: string; label: string; value: string; disabled: boolean; onChange: (uid: string, name: string) => void }) {
  const [list, setList] = useState<UserRow[] | null>(null);
  useEffect(() => {
    let live = true;
    accounts().then((l) => { if (live) setList(l); }, () => { if (live) setList([]); });
    return () => { live = false; };
  }, []);
  return (
    <select id={id} aria-label={label} value={value} disabled={disabled || !list} onChange={(e) => onChange(e.target.value, list?.find((u) => u.uid === e.target.value)?.name ?? '')}>
      <option value="">{list ? 'No account' : 'Loading…'}</option>
      {value && list && !list.some((u) => u.uid === value) && <option value={value}>Unknown account</option>}
      {list?.map((u) => <option key={u.uid} value={u.uid}>{u.name ? `${u.name} (${u.email})` : u.email}</option>)}
    </select>
  );
}
