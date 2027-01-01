import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { EMPTY, LEVELS, MAX, TRIBES, detailsChanged, neededBlank, validate, type Details } from '../data/memberDetails';
import { myDetails, saveMyDetails } from '../services/memberDetails';

type Text = Exclude<keyof Details, 'experienceLevel' | 'tribe' | 'medicalConditions'>;
interface Field { key: Text; label: string; type?: string; auto?: string }
const ABOUT: Field[] = [
  { key: 'fullName', label: 'Full name', auto: 'name' }, { key: 'nickname', label: 'Nickname', auto: 'nickname' },
];
const CONTACT: Field[] = [
  { key: 'mobile', label: 'Mobile number', type: 'tel', auto: 'tel' }, { key: 'dateOfBirth', label: 'Date of birth', type: 'date', auto: 'bday' },
];
const ADDRESS: Field = { key: 'address', label: 'Address', auto: 'street-address' };
const EMERGENCY: Field[] = [
  { key: 'ecName', label: 'Emergency contact name' }, { key: 'ecMobile', label: 'Emergency contact mobile', type: 'tel' }, { key: 'ecRelationship', label: 'Relationship to you' },
];
const ISO = /^(\d{4}-\d{2}-\d{2})?$/; // older entries were typed freely: a date picker would show those as blank

function Choice({ id, label, value, options, onChange }: { id: string; label: string; value: string; options: readonly (readonly [string, string])[]; onChange: (v: string) => void }) {
  return (
    <div className="editor-field">
      <label htmlFor={id}>{label}</label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">Not set</option>
        {options.map(([k, name]) => <option key={k} value={k}>{name}</option>)}
      </select>
    </div>
  );
}

function TextField({ field, d, saved, onChange }: { field: Field; d: Details; saved: Details; onChange: (v: string) => void }) {
  const { key, label, auto } = field;
  const needed = neededBlank(d, key);
  const type = field.type === 'date' && !ISO.test(saved[key]) ? 'text' : field.type;
  return (
    <div className="editor-field">
      <label htmlFor={`d-${key}`}>{label}</label>
      <input id={`d-${key}`} type={type ?? 'text'} autoComplete={auto ?? 'off'} maxLength={MAX[key]} value={d[key]} aria-describedby={needed ? `d-${key}-needed` : undefined} onChange={(e) => onChange(e.target.value)} />
      {needed && <small id={`d-${key}-needed`} className="dupe-tag">Needed to register</small>}
    </div>
  );
}

const Section = ({ title, children }: { title: string; children: ReactNode }) => <fieldset className="register-section aside-card"><legend className="sr-only">{title}</legend><h2 aria-hidden="true">{title}</h2>{children}</fieldset>;

function SaveBar({ busy, message, ok, dirty }: { busy: boolean; message: string; ok: boolean; dirty: boolean }) {
  return (
    <div className="editor-actions">
      <button type="submit" className="btn btn-primary" disabled={busy || !dirty}>{busy ? 'Saving…' : 'Save details'}</button>
      {dirty && !busy && <span className="dupe-tag" role="status">Unsaved changes</span>}
      {message && !(ok && dirty) /* typed on while saving */ && <span role={ok ? 'status' : 'alert'} className={ok ? 'form-saved' : 'field-error'}>{message}</span>}
    </div>
  );
}

// The editable part of Profile. `onDetails` tells the page what is filled in, as it is typed.
export default function DetailsForm({ uid, onDetails }: { uid: string; onDetails: (d: Details) => void }) {
  const [d, setD] = useState<Details | null>(null);
  const [saved, setSaved] = useState<Details>(EMPTY);
  const [state, setState] = useState({ busy: false, message: '', ok: false });
  useEffect(() => {
    myDetails(uid).then((v) => { setD(v); setSaved(v); onDetails(v); }, (e: Error) => setState({ busy: false, ok: false, message: `Couldn’t load your saved details: ${e.message} Reload the page to try again.` }));
  }, [uid, onDetails]);
  // No form after a failed load: saving blanks would overwrite the real details.
  if (!d) return state.message ? <p role="alert" className="field-error">{state.message}</p> : <p role="status">Loading…</p>;
  const set = (k: keyof Details) => (v: string) => {
    const next = { ...d, [k]: v };
    setD(next);
    onDetails(next);
    if (state.ok) setState({ busy: false, ok: false, message: '' });
  };
  const dirty = detailsChanged(d, saved);
  const save = async (e: FormEvent) => {
    e.preventDefault();
    const problem = validate(d);
    if (problem) return setState({ busy: false, ok: false, message: problem });
    setState({ busy: true, ok: false, message: '' });
    try {
      await saveMyDetails(uid, d);
      setSaved(d);
      setState({ busy: false, ok: true, message: 'Saved.' });
    } catch (err) {
      setState({ busy: false, ok: false, message: `Not saved: ${(err as Error).message}` });
    }
  };
  const text = (field: Field) => <TextField key={field.key} field={field} d={d} saved={saved} onChange={set(field.key)} />;
  return (
    <form className={`register-form${dirty || state.message ? ' details-form' : ''}`} /* the save bar follows only while there is something to save */ onSubmit={(e) => void save(e)} noValidate>
      <Section title="About you"><div className="profile-facts">{ABOUT.map(text)}</div><div className="profile-facts">{CONTACT.map(text)}</div>{text(ADDRESS)}</Section>
      <Section title="Emergency contact"><div className="profile-facts">{EMERGENCY.map(text)}</div></Section>
      <Section title="Climbing and health">
        <div className="profile-facts">
          <Choice id="d-level" label="Climbing experience" value={d.experienceLevel} options={LEVELS} onChange={set('experienceLevel')} />
          <Choice id="d-tribe" label="Sportsfest tribe" value={d.tribe} options={TRIBES} onChange={set('tribe')} />
        </div>
        <div className="editor-field">
          <label htmlFor="d-medical">Medical conditions or allergies</label>
          <textarea id="d-medical" maxLength={MAX.medicalConditions} placeholder="Blank if none" value={d.medicalConditions} onChange={(e) => set('medicalConditions')(e.target.value)} />
        </div>
      </Section>
      <SaveBar {...state} dirty={dirty} />
    </form>
  );
}
