import { readAll } from '../../src/frontend/services/pagedRead';

const fs = vi.hoisted(() => ({ total: 2500, calls: 0 }));
vi.mock('firebase/firestore/lite', () => ({
  documentId: () => 'id', orderBy: () => 'order', limit: (n: number) => ({ n }), query: (_b: unknown, ...parts: unknown[]) => parts,
  startAfter: (d: { i: number }) => ({ after: d.i }),
  getDocs: async (parts: ({ after?: number; n?: number } | string)[]) => {
    fs.calls += 1;
    const from = (parts.find((p) => typeof p === 'object' && 'after' in p) as { after: number } | undefined)?.after ?? -1;
    const docs = Array.from({ length: Math.max(0, Math.min(1000, fs.total - from - 1)) }, (_, k) => ({ i: from + 1 + k }));
    return { docs, size: docs.length };
  },
}));

describe('paged read (Members #7)', () => {
  it('reads every page until a short one', async () => {
    fs.calls = 0;
    const r = await readAll({} as never);
    expect([r.docs.length, r.capped, fs.calls]).toEqual([2500, false, 3]);
  });

  it('stops at the cap and says so', async () => {
    fs.total = 5000;
    const r = await readAll({} as never, 2000);
    expect([r.docs.length, r.capped]).toEqual([2000, true]);
  });
});
