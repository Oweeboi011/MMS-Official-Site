import { useEffect, useState } from 'react';
import { properSessions, type ProperSession } from '../../data/trainingIntake';
import { loadProperEntries } from '../../services/publicData';

function problemWith(list: ProperSession[] | null, failed: boolean, value: string): string {
  if (failed) return 'Could not load the calendar sessions. Close this form and try again.';
  if (!list || list.some((s) => s.id === value)) return '';
  if (value) return 'This session is no longer published or marked BMC Proper: nobody can register until you pick another.';
  return list.length ? '' : 'No published session is marked BMC Proper yet. Mark it in Edit event first.';
}

// Picks the BMC Proper session a later course requires (stores its calendar entry id).
export default function ProperSessionSelect({ id, value, disabled, onChange }: { id: string; value: string; disabled: boolean; onChange: (entryId: string) => void }) {
  const [list, setList] = useState<ProperSession[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    void loadProperEntries().then((entries) => {
      if (!live) return;
      if (entries) setList(properSessions(entries));
      else setFailed(true);
    });
    return () => { live = false; };
  }, []);
  const problem = problemWith(list, failed, value);
  const waiting = failed ? 'Unavailable' : 'Loading…';
  const known = list?.some((s) => s.id === value);
  return (
    <>
      <select id={id} value={value} disabled={disabled || !list} onChange={(e) => onChange(e.target.value)}>
        <option value="">{list ? 'Choose…' : waiting}</option>
        {value && !known && <option value={value}>{list ? 'Selected session unavailable' : waiting}</option>}
        {list?.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
      </select>
      {problem && <span role="alert">{problem}</span>}
    </>
  );
}
