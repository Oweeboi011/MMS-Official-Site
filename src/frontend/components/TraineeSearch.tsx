import { useState } from 'react';
import { accountNames, type AccountName } from '../services/eventParticipants';

const STAGE: Record<string, string> = { trainee: 'Trainee', probationary: 'Probationary', full: 'Full-fledged' };
const label = (a: AccountName) => [a.name, a.member ? STAGE[a.stage] || 'Member' : 'Guest account'].join(' · ');

// Add a trainee: type a name, pick their account from the matches, or add the name alone (no account).
export default function TraineeSearch({ taken, onAdd }: { taken: readonly string[]; onAdd: (name: string, uid: string) => void }) {
  const [text, setText] = useState('');
  const [all, setAll] = useState<AccountName[] | null>(null);
  const [error, setError] = useState('');
  const load = () => { if (!all) accountNames().then(setAll, () => setError('Could not search accounts; you can still add a name.')); };
  const q = text.trim().toLowerCase();
  const matches = q.length >= 2 && all ? all.filter((a) => a.name.toLowerCase().includes(q) && !taken.includes(a.uid)).slice(0, 8) : [];
  const add = (name: string, uid = '') => { onAdd(name, uid); setText(''); };
  return (
    <div className="participant-add">
      <label htmlFor="trainee-search">Add a trainee</label>
      <input id="trainee-search" maxLength={120} value={text} placeholder="Type a name" autoComplete="off" onFocus={load} onChange={(e) => { load(); setText(e.target.value); }} />
      {q.length >= 2 && (
        <ul className="trainee-matches" aria-label="Matching accounts">
          {matches.map((a) => <li key={a.uid}><button type="button" className="link-button" onClick={() => add(a.name, a.uid)}>{label(a)}</button></li>)}
          {all && matches.length === 0 && <li className="climb-muted">No account matches.</li>}
          <li><button type="button" className="link-button" onClick={() => add(text)}>Add “{text.trim()}” without an account</button></li>
        </ul>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
