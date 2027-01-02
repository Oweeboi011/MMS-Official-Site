import { useState } from 'react';
import { optionalFees } from '../../data/feeEngine';
import { pesoLabel } from '../../data/feeModel';
import { guestsProblem } from '../../data/guests';
import { canJoinOnly, editForm, editPatch, feeDelta, guestFeeUnits, sponsorCommittees, type RegEditForm } from '../../data/regEdit';
import { editRegistration } from '../../services/adminRegistrations';
import Modal from '../Modal';
import GuestsEditor from '../GuestsEditor';
import type { RowProps } from './rowProps';

type Text = 'name' | 'mobile' | 'ecName' | 'ecMobile' | 'ecRelationship' | 'medicalConditions';
const TEXT: [Text, string][] = [['name', 'Name'], ['mobile', 'Mobile'], ['ecName', 'Emergency contact'], ['ecMobile', 'Emergency mobile'], ['ecRelationship', 'Relationship'], ['medicalConditions', 'Medical conditions']];
const peso = (n: number) => pesoLabel(String(n));
const flip = (list: string[], label: string, on: boolean) => (on ? [...new Set([...list, label])] : list.filter((l) => l !== label));

function Form({ reg, run, busy, onDone }: RowProps & { onDone: () => void }) {
  const ctx = reg.ctx ?? { fees: [], startIso: '', groups: {} };
  const [f, setF] = useState<RegEditForm>(() => editForm(reg.raw));
  const set = (patch: Partial<RegEditForm>) => setF((x) => ({ ...x, ...patch }));
  const problem = guestsProblem(f.guests, ctx.startIso || undefined, true);
  const delta = feeDelta(reg.id, reg.raw, ctx, f);
  const committees = sponsorCommittees(reg.raw, ctx);
  const owes = ctx.fees.filter((x) => !x.isGuestFee || f.memberType === 'joiner');
  const save = () => run(async () => {
    const change = [f.memberType !== editForm(reg.raw).memberType && `type → ${f.memberType}`, f.joining !== editForm(reg.raw).joining && (f.joining ? 'joining only' : 'trainee'), f.committees.join() !== editForm(reg.raw).committees.join() && `committees → ${f.committees.join(', ') || 'none'}`, delta && `owed ${peso(delta.before)} → ${peso(delta.after)}`].filter(Boolean).join(' · ');
    await editRegistration(reg, editPatch(reg.raw, ctx, f, null), change);
    onDone();
  });
  return (
    <form className="editor-form" onSubmit={(e) => { e.preventDefault(); if (!problem) save(); }}>
      {TEXT.map(([key, label]) => <label key={key} className="editor-field">{label}<input value={f[key]} disabled={busy} onChange={(e) => set({ [key]: e.target.value })} /></label>)}
      <label className="editor-field">Participant type
        <select value={f.memberType} disabled={busy} onChange={(e) => set({ memberType: e.target.value as RegEditForm['memberType'] })}><option value="member">MMS member</option><option value="joiner">Guest (pays the guest fee)</option></select>
      </label>
      {canJoinOnly(reg.raw, ctx) && <label className="consent-check"><input type="checkbox" checked={f.joining} disabled={busy} onChange={(e) => set({ joining: e.target.checked })} /> Joining only, not a trainee (skips Trainees only fees)</label>}
      {committees.length > 0 && (
        <fieldset><legend>Committee (for sponsored fees)</legend>{committees.map(([id, name]) => (
          <label key={id} className="consent-check"><input type="checkbox" checked={f.committees.includes(id)} disabled={busy} onChange={(e) => set({ committees: flip(f.committees, id, e.target.checked) })} /> {name}</label>
        ))}</fieldset>
      )}
      {optionalFees(ctx.fees).length > 0 && (
        <fieldset><legend>Services they take</legend>{optionalFees(ctx.fees).map((x) => (
          <label key={x.label} className="consent-check"><input type="checkbox" checked={f.services.includes(x.label)} disabled={busy} onChange={(e) => set({ services: flip(f.services, x.label, e.target.checked) })} /> {x.label} ({x.amount})</label>
        ))}</fieldset>
      )}
      <GuestsEditor byAge guests={f.guests} units={guestFeeUnits(ctx)} disabled={busy} onChange={(guests) => set({ guests })} />
      {owes.length > 0 && (
        <fieldset><legend>Paid directly (to the venue or locals, not MMS)</legend>{owes.map((x) => (
          <label key={x.label} className="consent-check"><input type="checkbox" checked={f.selfPaidFees.includes(x.label)} disabled={busy} onChange={(e) => set({ selfPaidFees: flip(f.selfPaidFees, x.label, e.target.checked) })} /> {x.label}</label>
        ))}</fieldset>
      )}
      {delta && <p role="status">Owed changes from <strong>{peso(delta.before)}</strong> to <strong>{peso(delta.after)}</strong>.</p>}
      {problem && <p className="field-error" role="alert">{problem}</p>}
      <div className="editor-actions"><button type="submit" className="btn btn-primary" disabled={busy || Boolean(problem)}>Save</button></div>
    </form>
  );
}

// Officer edit of one registration, in a modal.
export default function EditRegistration(props: RowProps) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="link-button" onClick={() => setOpen(true)}>Edit registration</button>
      {open && <Modal title={`Edit ${props.reg.name}`} onClose={() => setOpen(false)} wide><Form {...props} onDone={() => setOpen(false)} /></Modal>}
    </>
  );
}
