// #163 audit trail of sensitive admin actions (old app shape; rules: admins create + read, nobody edits or deletes).
import { addDoc, collection, getDocs, limit, orderBy, query, serverTimestamp, where, type QueryDocumentSnapshot } from 'firebase/firestore/lite';
import { firebase } from './firebase';

export interface AuditEvent { action: string; targetType: 'registration' | 'climb' | 'user' | 'content' | 'task' | 'merchOrder'; targetId: string; targetLabel?: string; details?: string }
export interface AuditEntry extends AuditEvent { id: string; actorName: string; createdAt: number }

// Best effort: a logging failure must never block the action it describes.
export async function logAudit(e: AuditEvent): Promise<void> {
  const user = firebase().auth.currentUser;
  try {
    await addDoc(collection(firebase().db, 'auditLog'), {
      actorUid: user?.uid ?? null, actorName: user?.email ?? 'Admin', action: e.action, targetType: e.targetType,
      targetId: e.targetId, targetLabel: (e.targetLabel ?? '').slice(0, 200), details: (e.details ?? '').slice(0, 500), createdAt: serverTimestamp(),
    });
  } catch {
    // best effort
  }
}

const millis = (v: unknown) => (v && typeof v === 'object' && 'toMillis' in v ? (v as { toMillis: () => number }).toMillis() : 0);

const toEntry = (d: QueryDocumentSnapshot): AuditEntry => {
  const v = d.data();
  return { id: d.id, actorName: String(v.actorName ?? ''), action: String(v.action ?? ''), targetType: v.targetType, targetId: String(v.targetId ?? ''),
    targetLabel: String(v.targetLabel ?? ''), details: String(v.details ?? ''), createdAt: millis(v.createdAt) };
};

export async function recentAudit(max = 200): Promise<AuditEntry[]> {
  const snap = await getDocs(query(collection(firebase().db, 'auditLog'), orderBy('createdAt', 'desc'), limit(max)));
  return snap.docs.map(toEntry);
}

// Entries about any of these targets (a climb and its registrations), newest first. `in` takes 30 ids a query; no index needed.
export async function auditFor(targetIds: string[], max = 300): Promise<AuditEntry[]> {
  const ids = [...new Set(targetIds.filter(Boolean))];
  const chunks = Array.from({ length: Math.ceil(ids.length / 30) }, (_, i) => ids.slice(i * 30, i * 30 + 30));
  const snaps = await Promise.all(chunks.map((c) => getDocs(query(collection(firebase().db, 'auditLog'), where('targetId', 'in', c), limit(max)))));
  return snaps.flatMap((s) => s.docs.map(toEntry)).sort((a, b) => b.createdAt - a.createdAt).slice(0, max);
}
