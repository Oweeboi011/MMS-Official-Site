import { useState } from 'react';
import { LEVELS, TRIBES, type Details } from '../../data/memberDetails';
import { logAudit } from '../../services/auditLog';
import { myDetails } from '../../services/memberDetails';

const labelOf = (options: readonly (readonly [string, string])[], key: string) => options.find(([k]) => k === key)?.[1] ?? '';

function rows(d: Details): [string, string][] {
  return [
    ['Full name', d.fullName], ['Nickname', d.nickname], ['Mobile', d.mobile], ['Date of birth', d.dateOfBirth], ['Address', d.address],
    ['Emergency contact', [d.ecName, d.ecRelationship && `(${d.ecRelationship})`, d.ecMobile].filter(Boolean).join(' ')],
    ['Climbing experience', labelOf(LEVELS, d.experienceLevel)], ['Medical conditions or allergies', d.medicalConditions],
    ['BMC batch', d.batch], ['Sportsfest tribe', labelOf(TRIBES, d.tribe)],
  ];
}

// A member's private Profile details (memberDetails; rules: admins read). Health data: loaded and audit-logged on open.
export default function MemberDetailsPanel({ uid, label }: { uid: string; label: string }) {
  const [d, setD] = useState<Details | null>(null);
  const [message, setMessage] = useState('');
  const load = (open: boolean) => {
    if (!open || d) return;
    myDetails(uid).then((x) => {
      setD(x);
      void logAudit({ action: 'viewed member details', targetType: 'user', targetId: uid, targetLabel: label });
    }, (e: Error) => setMessage(`Couldn’t load: ${e.message}`));
  };
  return (
    <details className="register-section" onToggle={(e) => load(e.currentTarget.open)}>
      <summary><strong>Contact, emergency and health details</strong></summary>
      {message && <p role="alert" className="field-error">{message}</p>}
      {!d && !message && <p role="status">Loading…</p>}
      {d && (
        <dl className="receipt-grid">
          {rows(d).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v || '—'}</dd></div>)}
        </dl>
      )}
      <p className="climb-muted">Private: only the member and admins see this. Opening it is recorded in the audit log.</p>
    </details>
  );
}
