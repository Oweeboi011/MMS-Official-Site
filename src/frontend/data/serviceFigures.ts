// The insight callables' answers in plain words for the Insights service cards. Pure: the service fetches, this labels.
type Doc = Record<string, unknown>;
export type ServiceRow = [label: string, value: string];

const num = (v: unknown) => (typeof v === 'number' ? v.toLocaleString('en-PH') : '—');
const list = (v: unknown) => (Array.isArray(v) ? (v as Doc[]) : []);
const usd = (v: unknown) => (typeof v === 'number' ? `US$${v.toFixed(2)}` : '—');

export function bytesText(v: unknown): string {
  if (typeof v !== 'number') return '—';
  const mb = v / 1024 ** 2;
  return mb >= 1024 ? `${(mb / 1024).toFixed(1)} GB` : `${mb.toFixed(1)} MB`;
}

// payment_reminder → Payment reminder; stored closeout types read "post-climb report" (owner's name for it).
export function plainName(key: string): string {
  const words = key.replace('climb_closeout', 'post-climb report').replace(/_/g, ' ').trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

const ROWS: Record<string, (d: Doc) => ServiceRow[]> = {
  getFunctionHealth: (d) => [['Runs', num(d.executionCount)], ['Failed runs', num(d.failedCount)]],
  getStorageUsage: (d) => [
    ['Total', `${bytesText(d.totalBytes)} in ${num(d.totalFiles)} files`],
    ...list(d.folders).filter((f) => Number(f.fileCount) > 0).sort((a, b) => Number(b.bytes) - Number(a.bytes))
      .map((f): ServiceRow => [plainName(String(f.folder).replace(/-/g, '_')), bytesText(f.bytes)]),
  ],
  getBillingCost: (d) => [[`Total, ${String(d.month ?? 'this month')}`, usd(d.totalCost)], ...list(d.byService).map((s): ServiceRow => [String(s.service), usd(s.cost)])],
  getEmailStats: (d) => [
    ['Sent', num(d.requests)], ['Delivered', num(d.delivered)], ['Opened', num(d.uniqueOpens)],
    ['Bounced', num(Number(d.hardBounces ?? 0) + Number(d.softBounces ?? 0))], ['Blocked', num(d.blocked)], ['Marked as spam', num(d.spamReports)],
  ],
};

// A service that isn't set up says why instead of showing figures.
export function serviceFigures(name: string, d: Doc): { rows: ServiceRow[]; note?: string } {
  if (d.configured === false) return { rows: [], note: String(d.reason ?? 'Not set up.') };
  return { rows: ROWS[name]?.(d) ?? [] };
}
