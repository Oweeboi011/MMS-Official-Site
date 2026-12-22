import type { AdminReg } from '../../data/adminRegistrations';
import { getGuests } from '../../data/guests';
import type { CloseoutFinancial, CloseoutPlanSnapshot } from '../../data/climbCloseout';
import { reportProgress, type DetailsDraft } from '../../data/closeoutTemplate';
import { peso } from '../../lib/peso';
import { FeedbackTables, OfficialsTable, TemplateFields, TimedItinerary, linksOk } from './CloseoutTemplateFields';

export interface CloseoutDraft {
  narrative: string;
  actualDates: string;
  actualLocation: string;
  actualItinerary: string;
  feedback: string;
  attendance: string[];
  attendanceConfirmed: boolean;
  details: DetailsDraft;
  handoverDate: string;
  recipient: string;
}

interface AttendancePerson { key: string; name: string; status: string }

function attendanceRoster(regs: AdminReg[]): AttendancePerson[] {
  return regs.flatMap((reg) => [
    { key: reg.id, name: reg.name || 'Unnamed registrant', status: reg.status },
    ...getGuests(reg.raw).map((guest, index) => ({
      key: `${reg.id}:guest:${index}`,
      name: guest.name || `Guest ${index + 1}`,
      status: 'guest',
    })),
  ]);
}

export function CloseoutTotals({ financial }: { financial: CloseoutFinancial }) {
  return (
    <dl>
      <dt>Verified collections</dt><dd>{peso(financial.verifiedCollections)}</dd>
      <dt>Refunds</dt><dd>{peso(financial.refunds)}</dd>
      <dt>Actual expenses</dt><dd>{peso(financial.actualExpenses)}</dd>
      <dt>MMS income retained by MMS</dt><dd>{peso(financial.mmsIncome)}</dd>
      <dt>Outstanding balances</dt><dd>{peso(financial.outstandingBalances)}</dd>
      <dt>Payments under review</dt><dd>{peso(financial.unverifiedPayments)}</dd>
      <dt>Registrations without a usable fee schedule</dt><dd>{financial.unpricedRegistrations}</dd>
      <dt>Surplus / shortfall</dt><dd>{financial.shortfall > 0 ? `Shortfall ${peso(financial.shortfall)}` : `Surplus ${peso(financial.surplus)}`}</dd>
      <dt>Handover to ExeCom</dt><dd>{peso(financial.handoverAmount)}</dd>
    </dl>
  );
}

function PlannedItinerary({ plan }: { plan: CloseoutPlanSnapshot | null }) {
  if (!plan) return <p className="climb-muted">No original itinerary snapshot is available.</p>;
  return (
    <div>
      <h3>Original plan at completion</h3>
      <p>{[plan.dates, plan.location].filter(Boolean).join(' · ') || 'No dates or location recorded.'}</p>
      {plan.itinerary.length
        ? plan.itinerary.map((day, index) => (
          <div key={`${day.day}-${index}`}>
            <h4>{day.day || `Day ${index + 1}`}</h4>
            <ul>{day.entries.map((entry, entryIndex) => <li key={`${entry.time}-${entryIndex}`}>{[entry.time, entry.activity].filter(Boolean).join(' · ')}</li>)}</ul>
          </div>
        ))
        : <p className="climb-muted">No itinerary was recorded in the original plan.</p>}
    </div>
  );
}

function differsFromPlan(actual: string, planned: string) {
  return Boolean(actual.trim() && planned.trim() && actual.trim() !== planned.trim());
}

function ActualClimbDetails({ climbId, value, plan, busy, onChange }: {
  climbId: string;
  value: CloseoutDraft;
  plan: CloseoutPlanSnapshot | null;
  busy: boolean;
  onChange: (value: CloseoutDraft) => void;
}) {
  return (
    <>
      <PlannedItinerary plan={plan} />
      <label htmlFor={`closeout-dates-${climbId}`}>Actual climb dates</label>
      <input id={`closeout-dates-${climbId}`} maxLength={200} value={value.actualDates} disabled={busy} onChange={(event) => onChange({ ...value, actualDates: event.target.value })} />
      {plan?.dates && differsFromPlan(value.actualDates, plan.dates) &&
        <p role="alert">Actual dates differ from the original plan. Explain the change in the post-climb report.</p>}
      <label htmlFor={`closeout-location-${climbId}`}>Actual location</label>
      <input id={`closeout-location-${climbId}`} maxLength={200} value={value.actualLocation} disabled={busy} onChange={(event) => onChange({ ...value, actualLocation: event.target.value })} />
      {plan?.location && differsFromPlan(value.actualLocation, plan.location) &&
        <p role="alert">Actual location differs from the original plan. Explain the change in the post-climb report.</p>}
      <label htmlFor={`closeout-itinerary-${climbId}`}>Actual itinerary and changes</label>
      <textarea
        id={`closeout-itinerary-${climbId}`}
        maxLength={5000}
        rows={5}
        value={value.actualItinerary}
        disabled={busy}
        onChange={(event) => onChange({ ...value, actualItinerary: event.target.value })}
      />
    </>
  );
}

function AttendanceFields({ value, participants, busy, onChange }: {
  value: CloseoutDraft;
  participants: AttendancePerson[];
  busy: boolean;
  onChange: (value: CloseoutDraft) => void;
}) {
  const toggle = (list: string[], key: string, on: boolean) => (on ? [...list, key] : list.filter((k) => k !== key));
  return (
    <fieldset disabled={busy}>
      <legend>Actual attendance (pre-climb meeting and climb proper)</legend>
      {participants.length
        ? participants.map((person) => (
          <p key={person.key}>
            {person.name}{person.status ? ` · ${person.status}` : ''}{' '}
            <label>
              <input type="checkbox" aria-label={`Pre-climb: ${person.name}`} checked={value.details.preClimb.includes(person.key)}
                onChange={(event) => onChange({ ...value, details: { ...value.details, preClimb: toggle(value.details.preClimb, person.key, event.target.checked) } })} />
              Pre-climb
            </label>{' '}
            <label>
              <input type="checkbox" aria-label={`Climb proper: ${person.name}`} checked={value.attendance.includes(person.key)}
                onChange={(event) => onChange({ ...value, attendance: toggle(value.attendance, person.key, event.target.checked) })} />
              Climb proper
            </label>
          </p>
        ))
        : <p>No registration roster is available.</p>}
      <label>
        <input
          type="checkbox"
          checked={value.attendanceConfirmed}
          onChange={(event) => onChange({ ...value, attendanceConfirmed: event.target.checked })}
        />
        I checked the roster; unmarked people did not attend.
      </label>
    </fieldset>
  );
}

function HandoverFields({ climbId, value, busy, onChange }: {
  climbId: string;
  value: CloseoutDraft;
  busy: boolean;
  onChange: (value: CloseoutDraft) => void;
}) {
  return (
    <>
      <p>Record the handover amount shown above after excluding MMS income.</p>
      <label htmlFor={`handover-date-${climbId}`}>Handover date</label>
      <input id={`handover-date-${climbId}`} type="date" value={value.handoverDate} disabled={busy} onChange={(event) => onChange({ ...value, handoverDate: event.target.value })} />
      <label htmlFor={`handover-recipient-${climbId}`}>ExeCom recipient</label>
      <input id={`handover-recipient-${climbId}`} maxLength={120} value={value.recipient} disabled={busy} onChange={(event) => onChange({ ...value, recipient: event.target.value })} />
    </>
  );
}

function Progress({ parts }: { parts: { label: string; done: boolean }[] }) {
  const missing = parts.filter((p) => !p.done).map((p) => p.label);
  return <p className="climb-muted" role="status"><strong>{parts.length - missing.length} of {parts.length}</strong> parts needed to submit are done{missing.length > 0 && <>. Still needed: {missing.join(', ')}.</>}</p>;
}

export function CloseoutForm({ climbId, value, regs, plan, busy, needsHandover, financialReady, onChange, onSave }: {
  climbId: string;
  value: CloseoutDraft;
  regs: AdminReg[];
  plan: CloseoutPlanSnapshot | null;
  busy: boolean;
  needsHandover: boolean;
  financialReady: boolean;
  onChange: (value: CloseoutDraft) => void;
  onSave: (status: 'draft' | 'submitted') => void;
}) {
  const participants = attendanceRoster(regs);
  const details = { climbId, value: value.details, busy, onChange: (d: DetailsDraft) => onChange({ ...value, details: d }) };
  const parts = reportProgress(value, needsHandover);
  const blocked = busy || parts.some((p) => !p.done) || !linksOk(value.details);
  return (
    <div id="closeout-report-form" className="closeout-form">
      <Progress parts={parts} />
      {!financialReady && <p role="status">Save a draft to calculate the financial totals before submitting.</p>}
      <TemplateFields group="header" {...details} />
      <h3>Trail rating</h3>
      <TemplateFields group="trail" {...details} />
      <OfficialsTable {...details} />
      <label htmlFor={`closeout-narrative-${climbId}`}>What happened on the climb</label>
      <textarea
        id={`closeout-narrative-${climbId}`}
        maxLength={5000}
        rows={5}
        value={value.narrative}
        disabled={busy}
        onChange={(event) => onChange({ ...value, narrative: event.target.value })}
      />
      <ActualClimbDetails climbId={climbId} value={value} plan={plan} busy={busy} onChange={onChange} />
      <TimedItinerary {...details} />
      <FeedbackTables {...details} />
      <label htmlFor={`closeout-feedback-${climbId}`}>Lessons learned</label>
      <textarea
        id={`closeout-feedback-${climbId}`}
        maxLength={5000}
        rows={4}
        value={value.feedback}
        disabled={busy}
        onChange={(event) => onChange({ ...value, feedback: event.target.value })}
      />
      <AttendanceFields value={value} participants={participants} busy={busy} onChange={onChange} />
      <h3>Photos</h3>
      <TemplateFields group="photos" {...details} />
      {needsHandover && <HandoverFields climbId={climbId} value={value} busy={busy} onChange={onChange} />}
      <div className="editor-actions">
        <button type="button" className="btn" disabled={busy} onClick={() => onSave('draft')}>Save draft</button>
        <button type="button" className="btn btn-primary" disabled={blocked || !financialReady} onClick={() => onSave('submitted')}>Submit both reports to ExeCom</button>
      </div>
    </div>
  );
}
