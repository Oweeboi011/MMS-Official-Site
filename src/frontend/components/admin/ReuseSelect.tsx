import { useState } from 'react';

// "Start from an earlier climb": replaces the field with a copy; nothing saves until the form's Save.
export default function ReuseSelect({ id, options, disabled, onPick }: { id: string; options: { from: string; value: string }[]; disabled: boolean; onPick: (value: string) => void }) {
  const [pick, setPick] = useState('');
  if (!options.length) return null;
  const chosen = options.find((o) => o.from === pick); // by label: the list changes once a copy is in the form
  const copy = () => {
    if (!chosen) return;
    onPick(chosen.value);
    setPick('');
  };
  return (
    <div className="reuse-row">
      <label htmlFor={id}>Start from an earlier climb to this mountain</label>
      <select id={id} disabled={disabled} value={chosen ? pick : ''} onChange={(e) => setPick(e.target.value)}>
        <option value="">Choose…</option>
        {options.map((o) => <option key={o.from} value={o.from}>{o.from}</option>)}
      </select>
      <button type="button" className="chip" disabled={disabled || !chosen} onClick={copy}>Copy in</button>
      <small>Replaces what’s above. Not saved until you press Save.</small>
    </div>
  );
}
