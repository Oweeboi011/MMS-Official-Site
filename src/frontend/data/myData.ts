// A member's own records as one readable file (#442, RA 10173 right of access).
const isStamp = (v: unknown): v is { toDate: () => Date } => Boolean(v) && typeof v === 'object' && typeof (v as { toDate?: unknown }).toDate === 'function';

// Officers' working notes and who handled a record: not shown to members anywhere else either.
const OFFICER_ONLY = new Set(['adminNotes', 'verifiedBy', 'reviewedBy', 'recordedBy', 'addedBy', 'updatedBy']);

function readable(v: unknown): unknown {
  if (isStamp(v)) return v.toDate().toISOString();
  if (Array.isArray(v)) return v.map(readable);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).filter(([k]) => !OFFICER_ONLY.has(k)).map(([k, x]) => [k, readable(x)]));
  return v;
}

const ABOUT = 'Your records on the MMS website. Times are UTC. Not included: chat messages, the uploaded files themselves (receipts, documents, photos), officers’ notes and which officer handled a record. Ask an MMS admin about those.';

export const myDataFile = (sections: Record<string, unknown>, now: Date) =>
  JSON.stringify({ about: ABOUT, downloadedAt: now.toISOString(), ...(readable(sections) as object) }, null, 2);
