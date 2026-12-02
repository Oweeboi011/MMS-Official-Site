import { useState, type FormEvent } from 'react';
import { manilaYear } from '../../lib/manila';
import { ACCOUNT_TYPES, FIRST_YEAR, STAGES, type AccountType, type Membership, type Stage } from '../../data/membership';

type Run = (task: () => Promise<void>) => Promise<boolean>;

// Admin sets account type, membership stage and member-since year (the member can't change these).
export default function MembershipForm({ value, busy, run, onSave }: { value: Membership; busy: boolean; run: Run; onSave: (m: Membership) => Promise<void> }) {
  const [m, setM] = useState(value);
  const guest = m.accountType === 'guest';
  const thisYear = manilaYear(new Date());
  const years = Array.from({ length: thisYear - FIRST_YEAR + 1 }, (_, i) => thisYear - i);
  const changed = JSON.stringify(m) !== JSON.stringify(value);
  const submit = (e: FormEvent) => { e.preventDefault(); void run(() => onSave(guest ? { accountType: 'guest', stage: '', memberSince: null } : m)); };
  return (
    <form className="user-edit" onSubmit={submit}>
      <h3 className="fee-group">Membership</h3>
      <div className="editor-field"><label htmlFor="ms-type">Account type</label>
        <select id="ms-type" value={m.accountType} onChange={(e) => setM({ ...m, accountType: e.target.value as AccountType })}>
          <option value="">Not set</option>{ACCOUNT_TYPES.map(([k, n]) => <option key={k} value={k}>{n}</option>)}
        </select></div>
      <div className="editor-field"><label htmlFor="ms-stage">Membership stage</label>
        <select id="ms-stage" value={guest ? '' : m.stage} disabled={guest} onChange={(e) => setM({ ...m, stage: e.target.value as Stage })}>
          <option value="">Not set</option>{STAGES.map(([k, n]) => <option key={k} value={k}>{n}</option>)}
        </select></div>
      <div className="editor-field"><label htmlFor="ms-since">Member since</label>
        <select id="ms-since" value={guest || !m.memberSince ? '' : String(m.memberSince)} disabled={guest} onChange={(e) => setM({ ...m, memberSince: e.target.value ? Number(e.target.value) : null })}>
          <option value="">Not set</option>{years.map((y) => <option key={y}>{y}</option>)}
        </select></div>
      <button type="submit" className="btn" disabled={busy || !changed}>Save membership</button>
    </form>
  );
}
