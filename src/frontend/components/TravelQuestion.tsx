import { MAX_SEATS, travelOptions, travelValue, type Travel } from '../data/travel';
import type { FeeItem } from '../data/registration';

const SEATS = Array.from({ length: MAX_SEATS + 1 }, (_, n) => n);

// "How are you getting there?": on the register form and in My climbs.
export default function TravelQuestion({ id, fees, value, onChange, disabled }: { id: string; fees: FeeItem[]; value: Travel; onChange: (t: Travel) => void; disabled?: boolean }) {
  return (
    <fieldset className="register-section">
      <legend>How are you getting there?</legend>
      {travelOptions(fees).map((o) => (
        <label key={o.value} className="consent-check">
          <input type="radio" name={id} checked={travelValue(value) === o.value} disabled={disabled} onChange={() => onChange(o.travel)} /> {o.label}
        </label>
      ))}
      {value.ride === 'own' && (
        <div className="editor-field">
          <label htmlFor={`${id}-seats`}>Seats you can share</label>
          <select id={`${id}-seats`} value={value.seats} disabled={disabled} onChange={(e) => onChange({ ...value, seats: Number(e.target.value) })}>
            {SEATS.map((n) => <option key={n} value={n}>{n || 'None'}</option>)}
          </select>
        </div>
      )}
    </fieldset>
  );
}
