import { loadClimbPayTo } from '../../src/frontend/services/climbPrivate';

const docs = vi.hoisted(() => ({ rows: {} as Record<string, Record<string, unknown> | 'denied'> }));
vi.mock('../../src/frontend/services/firebase', () => ({ firebase: () => ({ db: {}, auth: { currentUser: null } }) }));
vi.mock('firebase/firestore/lite', async (original) => ({
  ...await original<object>(),
  doc: (_db: unknown, ...path: string[]) => path.join('/'),
  getDoc: async (path: string) => {
    const row = docs.rows[path];
    if (row === 'denied') throw Object.assign(new Error('denied'), { code: 'permission-denied' });
    return { exists: () => !!row, data: () => row };
  },
}));
const gcash = { gcashName: 'Lead', gcashNumber: '0917', gcashQrUrl: '' };
const own = { name: 'Lead', number: '0917', qrUrl: '' };

describe('loadClimbPayTo', () => {
  it('reads the live public record first, then the private one', async () => {
    docs.rows = { 'climbs/c': { status: 'open', ...gcash } };
    expect(await loadClimbPayTo('c')).toEqual(own);
    docs.rows = { 'climbs/c': { status: 'completed' }, 'climbPrivate/c': { payTo: gcash } };
    expect(await loadClimbPayTo('c')).toEqual(own);
    docs.rows = { 'climbs/c': { status: 'completed' } };
    expect(await loadClimbPayTo('c')).toBeNull();
  });

  it('fails when a finished climb’s details are refused, so the MMS account is never shown by mistake', async () => {
    docs.rows = { 'climbs/c': { status: 'completed' }, 'climbPrivate/c': 'denied' };
    await expect(loadClimbPayTo('c')).rejects.toThrow('denied');
    docs.rows = { 'climbs/c': { status: 'open' }, 'climbPrivate/c': 'denied' };
    expect(await loadClimbPayTo('c')).toBeNull();
  });
});
