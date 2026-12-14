import type { Guest } from '../data/guests';

type Unit = { key: string; label: string; labels: string[] };

// Guests on a registration (kids, family): name, birthdate (officers may give an age instead), the fees they skip.
export default function GuestsEditor({ guests, units, onChange, disabled, byAge = false }: { guests: Guest[]; units: Unit[]; onChange: (g: Guest[]) => void; disabled: boolean; byAge?: boolean }) {
  const set = (i: number, patch: Partial<Guest>) => onChange(guests.map((g, j) => (j === i ? { ...g, ...patch } : g)));
  const skips = (g: Guest, labels: string[]) => labels.every((l) => g.excludedFees?.includes(l));
  const toggle = (g: Guest, labels: string[], skip: boolean) => [...new Set((g.excludedFees ?? []).filter((l) => !labels.includes(l)).concat(skip ? labels : []))];
  return (
    <fieldset className="guests-editor">
      <legend>Guests ({guests.length})</legend>
      {guests.map((g, i) => (
        <div key={i /* position is the identity */} className="guest-row">
          <label>Name<input value={g.name} disabled={disabled} onChange={(e) => set(i, { name: e.target.value })} /></label>
          {byAge
            ? <label>Age on the climb<input inputMode="numeric" value={g.dateOfBirth ? '' : String(g.age ?? '')} placeholder={g.dateOfBirth ? `born ${g.dateOfBirth}` : ''} disabled={disabled}
              onChange={(e) => set(i, { age: e.target.value === '' ? undefined : Number(e.target.value), dateOfBirth: undefined })} /></label>
            : <label>Date of birth<input type="date" value={g.dateOfBirth ?? ''} disabled={disabled} onChange={(e) => set(i, { dateOfBirth: e.target.value, age: undefined })} /></label>}
          <label>Relationship<input value={g.relationship ?? ''} disabled={disabled} onChange={(e) => set(i, { relationship: e.target.value })} /></label>
          {units.length > 0 && (
            <p className="guest-skips"><small>Skips:</small> {units.map((u) => (
              <label key={u.key} className="consent-check"><input type="checkbox" checked={skips(g, u.labels)} disabled={disabled} onChange={(e) => set(i, { excludedFees: toggle(g, u.labels, e.target.checked) })} /> {u.label}</label>
            ))}</p>
          )}
          <button type="button" className="link-button" disabled={disabled} onClick={() => onChange(guests.filter((_, j) => j !== i))}>Remove guest</button>
        </div>
      ))}
      <button type="button" className="chip" disabled={disabled || guests.length >= 10} onClick={() => onChange([...guests, { name: '', relationship: '' }])}>Add guest</button>
    </fieldset>
  );
}
