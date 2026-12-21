import { DETAIL_TEXT, isHttpsLink, officialColumns, peopleColumns, timedItineraryColumns, type DetailGroup, type DetailsDraft } from '../../data/closeoutTemplate';
import RecordsInput from '../RecordsInput';

interface Props { climbId: string; value: DetailsDraft; busy: boolean; onChange: (value: DetailsDraft) => void }

// One group of the template's plain fields (header, trail rating, feedback points, photo links).
export function TemplateFields({ group, climbId, value, busy, onChange }: Props & { group: DetailGroup }) {
  return (
    <div className="admin-filterbar">
      {DETAIL_TEXT.filter((f) => f.group === group).map((f) => {
        const id = `closeout-${f.key}-${climbId}`;
        const bad = f.group === 'photos' && !isHttpsLink(value[f.key]);
        const change = (v: string) => onChange({ ...value, [f.key]: v });
        return (
          <span key={f.key} className={`editor-field${f.max > 300 ? ' filter-wide' : ''}`}>
            <label htmlFor={id}>{f.label}</label>
            {f.max > 300
              ? <textarea id={id} maxLength={f.max} rows={3} value={value[f.key]} disabled={busy} onChange={(e) => change(e.target.value)} />
              : <input id={id} maxLength={f.max} value={value[f.key]} disabled={busy} placeholder={'hint' in f ? f.hint : undefined} aria-invalid={bad || undefined} onChange={(e) => change(e.target.value)} />}
            {bad && <span role="alert" className="field-error">Use a link that starts with https://</span>}
          </span>
        );
      })}
    </div>
  );
}

export function OfficialsTable({ climbId, value, busy, onChange }: Props) {
  return (
    <>
      <h3>Climb officials</h3>
      <RecordsInput id={`closeout-officials-${climbId}`} label="Climb officials" columns={officialColumns} value={value.officials} disabled={busy} onChange={(officials) => onChange({ ...value, officials })} />
    </>
  );
}

export function TimedItinerary({ climbId, value, busy, onChange }: Props) {
  return (
    <>
      <h3>Actual itinerary by time (optional)</h3>
      <RecordsInput id={`closeout-timed-${climbId}`} label="Actual itinerary by time" columns={timedItineraryColumns} groupBy="day" value={value.itinerary} disabled={busy} onChange={(itinerary) => onChange({ ...value, itinerary })} />
    </>
  );
}

export function FeedbackTables({ climbId, value, busy, onChange }: Props) {
  return (
    <>
      <h3>Feedback</h3>
      <TemplateFields group="feedback" climbId={climbId} value={value} busy={busy} onChange={onChange} />
      <RecordsInput id={`closeout-people-${climbId}`} label="Feedback per person" columns={peopleColumns} value={value.people} disabled={busy} onChange={(people) => onChange({ ...value, people })} />
    </>
  );
}

export const linksOk = (value: DetailsDraft) => isHttpsLink(value.stravaLink) && isHttpsLink(value.photosLink);
