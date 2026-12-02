import { toAdminReg } from '../../src/frontend/data/adminRegistrations';
import { bulkPlan } from '../../src/frontend/data/bulkRegs';
import { applyBulk } from '../../src/frontend/services/adminRegistrations';

const calls = vi.hoisted(() => ({ updated: [] as string[], audit: [] as { targetId: string; details?: string }[] }));
vi.mock('firebase/firestore/lite', () => ({
  updateDoc: async (d: { id: string }) => { calls.updated.push(d.id); },
  doc: (_db: unknown, _c: string, id: string) => ({ id }),
  serverTimestamp: () => 'now',
}));
vi.mock('../../src/frontend/services/firebase', () => ({ firebase: () => ({ db: {} }) }));
vi.mock('../../src/frontend/services/firebaseEnv', () => ({ writesEnabled: true, readOnlyMessage: '' }));
vi.mock('../../src/frontend/services/auditLog', () => ({ logAudit: async (e: { targetId: string; details?: string }) => { calls.audit.push(e); } }));

describe('applyBulk', () => {
  it('writes one registration and one audit entry per selected registrant', async () => {
    const regs = Array.from({ length: 20 }, (_, i) => toAdminReg(`r${i}`, { name: `P${i}`, status: 'pending', climbId: 'c1', climbTitle: 'Pulag' }));
    await applyBulk(bulkPlan(regs, 'confirmed').steps, 'confirmed', { name: 'tl', uid: 'u' });
    expect(calls.updated).toHaveLength(20);
    expect(calls.audit.map((a) => a.targetId)).toEqual(regs.map((r) => r.id));
    expect(calls.audit.every((a) => a.details === 'confirmed')).toBe(true);
  });
});
