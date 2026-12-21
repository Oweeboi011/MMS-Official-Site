import { useState } from 'react';

// Long lists render in steps, so a 500-row table stays quick to load and scan.
const STEP = 50;
export function useShowMore() {
  const [limit, setLimit] = useState(STEP);
  return { limit, more: () => setLimit((n) => n + STEP) };
}

export default function ShowMore({ shown, total, onMore }: { shown: number; total: number; onMore: () => void }) {
  if (shown >= total) return null;
  return <p className="show-more">Showing {shown} of {total}. <button type="button" className="btn" onClick={onMore}>Show {Math.min(STEP, total - shown)} more</button></p>;
}
