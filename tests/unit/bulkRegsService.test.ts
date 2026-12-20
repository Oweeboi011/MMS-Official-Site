import { toAdminReg } from '../../src/frontend/data/adminRegistrations';
import { bulkPlan } from '../../src/frontend/data/bulkRegs';
import { applyBulk, climbRegistrations, recordRefund, splitPayment } from '../../src/frontend/services/adminRegistrations';

const split = vi.hoisted(() => ({ attempts: [] as Record<string, unknown>[], writes: [] as unknown[] }));

const calls = vi.hoisted(() => ({ updated: [] as string[], refunds: [] as unknown[][], audit: [] as { targetId: string; details?: string }[] }));
vi.mock('firebase/firestore/lite', () => ({
  runTransaction: async (_db: unknown, run: (tx: unknown) => Promise<number>) => {
    for (const docs of split.attempts) {
      const pending: unknown[] = [];
      const result = await run({
        get: async ({ id }: { id: string }) => ({ id, exists: () => !!docs[id], data: () => docs[id] }),
        update: ({ id }: { id: string }, data: unknown) => pending.push([id, data]),
      });
      if (docs === split.attempts.at(-1)) {
        split.writes.push(...pending);
        return result;
      }
    }
  },
  collection: () => ({}),
  where: () => ({}),
  limit: (max: number) => ({ max }),
  query: (_collection: unknown, ...filters: { max?: number }[]) => filters.find((f) => f.max !== undefined),
  getDocs: async (filter?: { max: number }) => ({
    docs: Array.from({ length: Math.min(filter?.max ?? 501, 501) }, (_, i) => ({
      id: `r${i}`, data: () => ({ climbId: 'c1', name: `P${i}` }),
    })),
  }),
  updateDoc: async (d: { id: string }) => { calls.updated.push(d.id); },
  doc: (_db: unknown, _c: string, id: string) => ({ id }),
  Timestamp: { now: () => 'stamp' },
  serverTimestamp: () => 'now',
}));
vi.mock('firebase/functions', () => ({
  getFunctions: () => ({}),
  httpsCallable: (_functions: unknown, name: string) => async (data: unknown) => {
    calls.refunds.push([name, data]);
    return { data: { success: true } };
  },
}));
vi.mock('../../src/frontend/services/firebase', () => ({ firebase: () => ({ app: {}, db: {} }) }));
vi.mock('../../src/frontend/services/firebaseEnv', () => ({ writesEnabled: true, readOnlyMessage: '' }));
vi.mock('../../src/frontend/services/auditLog', () => ({ logAudit: async (e: { targetId: string; details?: string }) => { calls.audit.push(e); } }));
vi.mock('../../src/frontend/services/feeContext', () => ({ feeContext: async () => undefined }));

it('includes registrations beyond the former per-climb roster cap', async () => {
  const regs = await climbRegistrations('c1');
  expect(regs).toHaveLength(501);
  expect(regs.some((reg) => reg.id === 'r500')).toBe(true);
});

it('rechecks refunds on transaction retry and keeps concurrent recipient payments', async () => {
  const payer = { climbId: 'c1', payments: [{ amount: 100, status: 'verified' }] };
  const recipient = { climbId: 'c1', payments: [{ amount: 40, status: 'submitted' }] };
  const move = (amount: number) => splitPayment(toAdminReg('p', payer), 0, [
    { reg: toAdminReg('r', { climbId: 'c1' }), amount },
  ], 'tl');
  split.attempts = [{ p: payer, r: recipient }, { p: { ...payer, refunds: [{ amount: 70 }] }, r: recipient }];
  await expect(move(50)).rejects.toThrow(/refund/i);
  expect(split.writes).toHaveLength(0);
  expect(calls.audit).toHaveLength(0);
  await move(30);
  expect(split.writes).toMatchObject([['p', { amountPaid: 70 }], ['r', { amountPaid: 70 }]]);
  expect(calls.audit).toHaveLength(1);
  calls.audit.length = 0;
});

it('sends refunds to the server-side transaction', async () => {
  const stale = toAdminReg('r1', { amountPaid: 100, paymentStatus: 'verified' });
  await recordRefund(stale, 30, 'Receipt 42', 'op-42');
  expect(calls.refunds).toEqual([[
    'recordRegistrationRefund',
    { registrationId: 'r1', amount: 30, note: 'Receipt 42', requestId: 'op-42' },
  ]]);
});

describe('applyBulk', () => {
  it('writes one registration and one audit entry per selected registrant', async () => {
    const regs = Array.from({ length: 20 }, (_, i) => toAdminReg(`r${i}`, { name: `P${i}`, status: 'pending', climbId: 'c1', climbTitle: 'Pulag' }));
    await applyBulk(bulkPlan(regs, 'confirmed').steps, 'confirmed', { name: 'tl', uid: 'u' });
    expect(calls.updated).toHaveLength(20);
    expect(calls.audit.map((a) => a.targetId)).toEqual(regs.map((r) => r.id));
    expect(calls.audit.every((a) => a.details === 'confirmed')).toBe(true);
  });
});
