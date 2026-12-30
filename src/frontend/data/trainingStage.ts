import { manilaYear } from '../lib/manila';
import type { Membership, Stage } from './membership';
import type { TraineeRow } from './traineeTracker';

// Owner 2026-12-30: trainee until graduated, then probationary; full once also inducted and the oath is taken.
export function stageByRule(r: Pick<TraineeRow, 'ready' | 'inducted' | 'oathTaken'>): Stage {
  if (!r.ready) return 'trainee';
  return r.inducted && r.oathTaken ? 'full' : 'probationary';
}

// What the account should become, or null when it already fits. Full members and other batches (here as guests) are left alone.
export function stageChange(row: TraineeRow, batch: string, m: Membership, now: Date): Membership | null {
  const year = Number(batch);
  if (m.stage === 'full' || (m.memberSince && m.memberSince !== year)) return null;
  const memberSince = year <= manilaYear(now) ? year : m.memberSince; // the rules refuse a coming year
  const stage = stageByRule(row);
  return m.stage === stage && m.memberSince === memberSince ? null : { ...m, accountType: 'member', stage, memberSince };
}
