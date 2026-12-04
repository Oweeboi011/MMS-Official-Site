import { useState } from 'react';
import { accountNames, type AccountName } from '../services/eventParticipants';

const STAGE: Record<string, string> = { trainee: 'Trainee', probationary: 'Probationary', full: 'Full-fledged' };
const label = (a: AccountName) => [a.name, a.member ? STAGE[a.stage] || 'Member' : 'Guest account'].join(' · ');

interface MatchesProps { text: string; all: AccountName[] | null; failed: boolean; taken: readonly string[]; add: (name: string, uid?: string) => void }

// Accounts matching the typed name (not already listed); a name-only add unless an account has exactly that name.
function Matches({ text, all, failed, taken, add }: MatchesProps) {
  const q = text.trim().toLowerCase();
  const matches = all ? all.filter((a) => a.name.toLowerCase().includes(q) && !taken.includes(a.uid)).slice(0, 8) : [];
  const exact = all?.some((a) => a.name.toLowerCase() === q);
  return (
    <ul className="trainee-matches" aria-label="Matching accounts">
      {!all && !failed && <li role="status">Searching accounts…</li>}
      {matches.map((a) => <li key={a.uid}><button type="button" className="link-button" onClick={() => add(a.name, a.uid)}>{label(a)}</button></li>)}
      {all && matches.length === 0 && <li className="climb-muted">No account matches.</li>}
      {(all || failed) && !exact && <li><button type="button" className="link-button" onClick={() => add(text)}>Add “{text.trim()}” without an account</button></li>}
    </ul>
  );
}

// Add a trainee: type a name, pick their account from the matches, or add the name alone (no account).
export default function TraineeSearch({ taken, onAdd }: { taken: readonly string[]; onAdd: (name: string, uid: string) => Promise<boolean> }) {
  const [text, setText] = useState('');
  const [all, setAll] = useState<AccountName[] | null>(null);
  const [error, setError] = useState('');
  const load = () => { if (!all) accountNames().then((a) => { setAll(a); setError(''); }, () => setError('Could not search accounts; you can still add a name.')); };
  const add = (name: string, uid = '') => { void onAdd(name, uid).then((ok) => { if (ok) setText(''); }); }; // keep the text if it failed
  return (
    <div className="participant-add">
      <label htmlFor="trainee-search">Add a trainee</label>
      <input id="trainee-search" maxLength={120} value={text} placeholder="Type a name" autoComplete="off" onFocus={load} onChange={(e) => { load(); setText(e.target.value); }} />
      {text.trim().length >= 2 && <Matches text={text} all={all} failed={Boolean(error)} taken={taken} add={add} />}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
