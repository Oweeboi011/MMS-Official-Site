import type { Membership, Stage } from './membership';
import type { TraineeRow } from './traineeTracker';

// Owner 2026-12-30: trainee until graduated, then probationary; full once also inducted and the oath is taken.
export function stageByRule(r: Pick<TraineeRow, 'ready' | 'inducted' | 'oathTaken'>): Stage {
  if (!r.ready) return 'trainee';
  return r.inducted && r.oathTaken ? 'full' : 'probationary';
}

const RANK: Record<Stage, number> = { '': 0, trainee: 1, probationary: 2, full: 3 };

// What the account should become, or null. Only ever a step up: attendance can be incomplete, so lowering someone is an
// admin's own call. Full members and people from another (or an unknown) batch, here as guests, are left alone.
export function stageChange(row: TraineeRow, batch: string, m: Membership, now: Date): Membership | null {
  const year = Number(batch);
  const otherBatch = m.memberSince ? m.memberSince !== year : m.stage === 'probationary';
  if (m.stage === 'full' || otherBatch) return null;
  const memberSince = year <= now.getUTCFullYear() ? year : m.memberSince; // the rules' clock: a coming year is refused
  const byRule = stageByRule(row);
  const stage = RANK[byRule] > RANK[m.stage] ? byRule : m.stage;
  const fits = m.accountType === 'member' && m.stage === stage && m.memberSince === memberSince;
  return fits ? null : { ...m, accountType: 'member', stage, memberSince };
}
