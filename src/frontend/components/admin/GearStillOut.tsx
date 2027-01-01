import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { dueText, gearHeldBy, gearSpec, type Holder } from '../../data/gear';
import { listRows, MAX_ROWS } from '../../services/siteData';

// Before the report is filed: MMS gear the climb's people still hold. Gear isn't tied to a climb, so it shows all of it.
export default function GearStillOut({ people }: { people: string[] }) {
  const [holders, setHolders] = useState<Holder[] | null>(null);
  const [cut, setCut] = useState(false);
  const [error, setError] = useState('');
  const uids = people.join('|');
  useEffect(() => {
    if (!uids) return;
    let live = true;
    listRows(gearSpec).then(
      (rows) => { if (live) { setHolders(gearHeldBy(rows.map((r) => r.data), uids.split('|'))); setCut(rows.length >= MAX_ROWS); setError(''); } },
      (e: { code?: string; message: string }) => { if (live && e.code !== 'permission-denied') setError(`Couldn’t check MMS gear: ${e.message}`); }, // contributors can't read gear
    );
    return () => { live = false; };
  }, [uids]);
  if (error) return <p role="alert" className="field-error">{error}</p>;
  if (!holders || !uids) return null;
  const partial = cut && <p>Only the first {MAX_ROWS} gear items were checked. See the <Link to="/gear">gear list</Link> for the rest.</p>;
  if (!holders.length) return partial || <p className="climb-muted">MMS gear: none of this climb’s confirmed climbers or officers hold any.</p>;
  return (
    <div className="climb-notice" role="note">
      MMS gear still out with this climb’s people. Collect it, then update the <Link to="/gear">gear list</Link>.
      <ul>{holders.map((h) => <li key={h.name}>{h.name}: {h.items.map((i) => [`${i.gear} × ${i.qty}`, i.due && `(${dueText(i.due)})`].filter(Boolean).join(' ')).join(', ')}</li>)}</ul>
      {partial}
    </div>
  );
}
