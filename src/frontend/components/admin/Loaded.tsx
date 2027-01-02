import { useEffect, useState, type ReactNode } from 'react';

type Load<T> = { ok: true; value: T } | { ok: false; error: string } | null;

// Loads once and shows the result; each part of a page waits and fails by itself.
export default function Loaded<T>({ load, children, what }: { load: () => Promise<T>; children: (value: T) => ReactNode; what: string }) {
  const [fn] = useState(() => load);
  const [state, setState] = useState<Load<T>>(null);
  useEffect(() => {
    let live = true;
    fn().then((value) => { if (live) setState({ ok: true, value }); }, (e: Error) => { if (live) setState({ ok: false, error: e.message }); });
    return () => { live = false; };
  }, [fn]);
  if (!state) return <p role="status">Loading {what}…</p>;
  if (!state.ok) return <p role="alert">Couldn’t load {what}: {state.error}</p>;
  return <>{children(state.value)}</>;
}
