// One climb for /climbs/:id. Separate from useSiteData so its mapper loads with the climb page chunk.
import { useEffect, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { toClimbDetail, type ClimbDetail } from '../data/climbDetail';
import { climbLoader, loadClimbAddresses } from './publicData';
import { useLoaded } from './useSiteData';

// undefined = loading or failed; null = no such public climb.
export function useClimb(id: string): ClimbDetail | null | undefined {
  const load = useMemo(() => () => climbLoader(id), [id]);
  const doc = useLoaded(load);
  if (doc === undefined) return undefined;
  return doc ? toClimbDetail(doc, new Date()) : null;
}

// The climb's readable address; a visit by its id moves there without leaving the page. `param` is what the URL holds
// (while another climb loads it isn't this one's id, so nothing moves).
export function useClimbAddress(climb: ClimbDetail | null | undefined, param: string, suffix = ''): string | undefined {
  const address = useLoaded(loadClimbAddresses)?.get(climb?.id ?? '');
  const navigate = useNavigate();
  const { search, hash } = useLocation();
  const move = Boolean(address) && param === climb?.id;
  useEffect(() => {
    if (move) void navigate({ pathname: `/climbs/${address}${suffix}`, search, hash }, { replace: true });
  }, [move, address, suffix, search, hash, navigate]);
  return address;
}
