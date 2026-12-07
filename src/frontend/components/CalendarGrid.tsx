import { eventImage } from '../data/samplePoster';
import { eventsOnDay, monthGrid, type CalendarEvent, type Month } from '../lib/monthGrid';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const longDay = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' });
const monthName = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const MAX_CHIPS = 2;

// On phones the chips hide; the day's first poster (or the sample poster) shows small instead.
const posterOf = (list: CalendarEvent[]) => (list.length ? eventImage(list.find((e) => e.poster) ?? list[0]) : undefined);

export const kindClass = (kind: string) => `kind-${kind.toLowerCase().replace(/[^a-z]+/g, '-')}`;
export const monthTitle = ({ year, month }: Month) => monthName.format(new Date(Date.UTC(year, month, 1)));
export const dayTitle = (day: string) => longDay.format(new Date(`${day}T00:00:00Z`));

function countLabel(n: number) {
  if (n === 0) return '';
  return `, ${n} ${n === 1 ? 'activity' : 'activities'}`;
}

interface Props {
  events: CalendarEvent[];
  month: Month;
  today: string;
  selected: string | null;
  onSelect: (day: string) => void;
  onMonth: (by: number) => void;
  onOpen: (event: CalendarEvent) => void;
}

// A real month grid: every day is a button; chips show on wide screens, a count on phones.
export default function CalendarGrid({ events, month, today, selected, onSelect, onMonth, onOpen }: Props) {
  const weeks = monthGrid(month);
  return (
    <div className="cal">
      <div className="cal-bar">
        <button type="button" className="chip" onClick={() => onMonth(-1)} aria-label="Previous month">‹</button>
        <h3 aria-live="polite">{monthTitle(month)}</h3>
        <button type="button" className="chip" onClick={() => onMonth(1)} aria-label="Next month">›</button>
      </div>
      <div className="table-wrap cal-wrap">
        <table className="cal-grid">
          <caption className="sr-only">Activities in {monthTitle(month)}</caption>
          <thead><tr>{WEEKDAYS.map((d) => <th key={d} scope="col">{d}</th>)}</tr></thead>
          <tbody>
            {weeks.map((week) => (
              <tr key={week[0]}>
                {week.map((day) => {
                  const list = eventsOnDay(events, day);
                  const inMonth = Number(day.slice(5, 7)) - 1 === month.month;
                  return (
                    <td key={day} className={inMonth ? undefined : 'is-outside'}>
                      <button
                        type="button"
                        className={`cal-day-btn${day === today ? ' is-today' : ''}${day === selected ? ' is-selected' : ''}`}
                        aria-label={dayTitle(day) + countLabel(list.length)}
                        aria-pressed={day === selected}
                        aria-current={day === today ? 'date' : undefined}
                        onClick={() => onSelect(day)}
                      >
                        <span className="cal-num">{Number(day.slice(8))}</span>
                      </button>
                      <div className="cal-things">
                        {list.slice(0, MAX_CHIPS).map((e) => <button type="button" key={`${e.start}-${e.title}`} className={`cal-chip ${kindClass(e.kind)}`} onClick={() => onOpen(e)}><img src={eventImage(e)} alt="" loading="lazy" />{e.title}</button>)}
                        {list.length > MAX_CHIPS && <span className="cal-more" aria-hidden="true">+{list.length - MAX_CHIPS} more</span>}
                        {list.length > 0 && <span className="cal-count" aria-hidden="true">{list.length}</span>}
                        {posterOf(list) && <img className="cal-cell-poster" src={posterOf(list)} alt="" loading="lazy" />}
                      </div>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
