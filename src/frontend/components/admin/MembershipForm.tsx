import { useState, type FormEvent } from 'react';
import { manilaYear } from '../../lib/manila';
import { ACCOUNT_TYPES, FIRST_YEAR, MEMBER_NO, STAGES, withNumberRule, type AccountType, type Membership, type Stage } from '../../data/membership';

type Run = (task: () => Promise<void>) => Promise<boolean>;

// Admin sets account type, membership stage and member-since year (the member can't change these).
// A membership number means full-fledged (owner 2026-12-21), so the stage is fixed while one is set.
function StageField({ stage, guest, numbered, onChange }: { stage: Stage; guest: boolean; numbered: boolean; onChange: (s: Stage) => void }) {
  return (
    <div className="editor-field"><label htmlFor="ms-stage">Membership stage</label>
      <select id="ms-stage" value={stage} disabled={guest || numbered} aria-describedby="ms-stage-hint" onChange={(e) => onChange(e.target.value as Stage)}>
        <option value="">Not set</option>{STAGES.map(([k, n]) => <option key={k} value={k}>{n}</option>)}
      </select>{numbered && <small id="ms-stage-hint" className="climb-muted">Has a membership number, so full-fledged.</small>}</div>
  );
}

export default function MembershipForm({ value, busy, run, onSave }: { value: Membership; busy: boolean; run: Run; onSave: (m: Membership) => Promise<void> }) {
  const [m, setM] = useState(value);
  const guest = m.accountType === 'guest';
  const thisYear = manilaYear(new Date());
  const years = Array.from({ length: thisYear - FIRST_YEAR + 1 }, (_, i) => thisYear - i);
  const changed = JSON.stringify(m) !== JSON.stringify(value);
  const badNo = !guest && m.memberNo.trim() !== '' && !MEMBER_NO.test(m.memberNo.trim());
  const submit = (e: FormEvent) => { e.preventDefault(); void run(() => onSave(guest ? { accountType: 'guest', stage: '', memberSince: null, memberNo: '' } : withNumberRule({ ...m, memberNo: m.memberNo.trim() }))); };
  const numbered = !guest && m.memberNo.trim() !== '';
  return (
    <form className="user-edit" onSubmit={submit}>
      <h3 className="fee-group">Membership</h3>
      <div className="editor-field"><label htmlFor="ms-type">Account type</label>
        <select id="ms-type" value={m.accountType} onChange={(e) => setM({ ...m, accountType: e.target.value as AccountType })}>
          <option value="">Not set</option>{ACCOUNT_TYPES.map(([k, n]) => <option key={k} value={k}>{n}</option>)}
        </select></div>
      <StageField stage={guest ? '' : m.stage} guest={guest} numbered={numbered} onChange={(stage) => setM({ ...m, stage })} />
      <div className="editor-field"><label htmlFor="ms-since">Batch (year)</label>
        <select id="ms-since" value={guest || !m.memberSince ? '' : String(m.memberSince)} disabled={guest} onChange={(e) => setM({ ...m, memberSince: e.target.value ? Number(e.target.value) : null })}>
          <option value="">Not set</option>{years.map((y) => <option key={y}>{y}</option>)}
        </select></div>
      <div className="editor-field"><label htmlFor="ms-no">Membership number</label>
        <input id="ms-no" value={guest ? '' : m.memberNo} disabled={guest} placeholder="24-000370" aria-describedby="ms-no-hint" aria-invalid={badNo}
          onChange={(e) => setM(withNumberRule({ ...m, memberNo: e.target.value }))} />
        <small id="ms-no-hint" className={badNo ? 'field-error' : 'climb-muted'}>From the batch's Board resolution: two digits, a dash, six digits. The first two digits aren't always the batch year (pandemic batches): set Batch separately.</small></div>
      <button type="submit" className="btn" disabled={busy || !changed || badNo}>Save membership</button>
    </form>
  );
}
