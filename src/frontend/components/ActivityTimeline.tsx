import { dateLabel } from '../data/entryBlocks';
import { isPast, monthOf, sortEvents, type CalendarEvent } from '../lib/monthGrid';
import { kindClass, monthTitle } from './CalendarGrid';

// Every activity in date order, grouped by month; finished ones are dimmed and labelled, the next one is flagged.
export default function ActivityTimeline({ events, today, onOpen }: { events: CalendarEvent[]; today: string; onOpen: (event: CalendarEvent) => void }) {
  const sorted = sortEvents(events);
  const next = sorted.find((e) => !isPast(e, today));
  const groups = sorted.reduce<{ key: string; items: CalendarEvent[] }[]>((acc, e) => {
    const key = monthTitle(monthOf(e.start));
    const last = acc[acc.length - 1];
    if (last?.key === key) last.items.push(e);
    else acc.push({ key, items: [e] });
    return acc;
  }, []);
  return (
    <div className="cal-timeline">
      {groups.map((g) => (
        <section key={g.key} aria-label={g.key}>
          <h4>{g.key}</h4>
          <ol>
            {g.items.map((e) => (
              <li key={`${e.start}-${e.title}`} className={`${kindClass(e.kind)}${isPast(e, today) ? ' is-past' : ''}`}>
                <span className="cal-when">{dateLabel(e.start, e.end)}</span>
                <span className="cal-what">
                  <strong><button type="button" className="cal-link" onClick={() => onOpen(e)}>{e.title}</button></strong>
                  <span className="cal-tags">
                    <span className="news-tag">{e.kind}</span>
                    {e.detail && <span>{e.detail}</span>}
                    {isPast(e, today) && <span>Done</span>}
                    {e === next && <span className="cal-next">Next up</span>}
                  </span>
                </span>
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}
