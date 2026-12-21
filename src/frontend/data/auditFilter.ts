// Audit log filters and CSV (#461): client-side over the loaded page, so no extra Firestore reads. Days are Manila days.
import { csvRows } from '../lib/csv';
import { manilaDay } from '../lib/manila';

export interface AuditRow { actorName: string; action: string; targetType: string; targetId: string; targetLabel?: string; details?: string; createdAt: number }
export interface AuditFilter { actor: string; action: string; from: string; to: string; target?: string; kind?: string }
export const NO_AUDIT_FILTER: AuditFilter = { actor: '', action: '', from: '', to: '' };

const dayOf = (ms: number) => (ms ? manilaDay(new Date(ms)) : '');

const inDays = (day: string, f: AuditFilter) => (!f.from || (day !== '' && day >= f.from)) && (!f.to || (day !== '' && day <= f.to));
const about = (r: AuditRow, f: AuditFilter) => (!f.target || r.targetId === f.target) && (!f.kind || r.targetType === f.kind);

export function filterAudit<T extends AuditRow>(rows: T[], f: AuditFilter): T[] {
  return rows.filter((r) => (!f.actor || r.actorName === f.actor) && (!f.action || r.action === f.action) && about(r, f) && inDays(dayOf(r.createdAt), f));
}

export const auditOptions = (rows: AuditRow[], key: 'actorName' | 'action' | 'targetType') => [...new Set(rows.map((r) => r[key]).filter(Boolean))].sort();

const stamp = (ms: number) => (ms ? new Date(ms + 8 * 3600_000).toISOString().slice(0, 16).replace('T', ' ') : '');

export const auditCsv = (rows: AuditRow[]) => csvRows([
  ['When (Manila)', 'Who', 'Action', 'Details', 'Target type', 'Target', 'Target id'],
  ...rows.map((r) => [stamp(r.createdAt), r.actorName, r.action, r.details ?? '', r.targetType, r.targetLabel ?? '', r.targetId]),
]);
