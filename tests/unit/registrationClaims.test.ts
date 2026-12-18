import { initialForm } from '../../src/frontend/data/registration';
import { register } from '../../src/frontend/services/registrations';
import { linkWalkIn } from '../../src/frontend/services/users';

const fake = vi.hoisted(() => ({ docs: new Map<string, Record<string, unknown>>() }));
vi.mock('firebase/functions', () => ({ getFunctions: vi.fn(), httpsCallable: vi.fn() }));
vi.mock('firebase/firestore/lite', () => ({
  collection: (_db: unknown, name: string) => ({ path: name }),
  doc: (parent: { path?: string }, ...parts: string[]) => parts.length
    ? { path: parts.join('/'), id: parts[parts.length - 1] }
    : { path: `${parent.path}/new-registration`, id: 'new-registration' },
  query: vi.fn(), where: vi.fn(), limit: vi.fn(), getDoc: vi.fn(), serverTimestamp: () => 'timestamp',
  getDocs: async () => ({ empty: false, docs: [{ id: 'member' }] }),
  updateDoc: vi.fn(), writeBatch: vi.fn(),
  runTransaction: async (_db: unknown, run: (tx: unknown) => Promise<void>) => {
    const writes: (() => void)[] = [];
    await run({
      get: async (ref: { path: string }) => ({ exists: () => fake.docs.has(ref.path), data: () => fake.docs.get(ref.path) }),
      set: (ref: { path: string }, value: Record<string, unknown>) => writes.push(() => fake.docs.set(ref.path, value)),
      update: (ref: { path: string }, value: Record<string, unknown>) => writes.push(() => fake.docs.set(ref.path, { ...fake.docs.get(ref.path), ...value })),
    });
    writes.forEach((write) => write());
  },
}));
vi.mock('../../src/frontend/services/firebase', () => ({ firebase: () => ({ db: {} }) }));
vi.mock('../../src/frontend/services/firebaseEnv', () => ({ writesEnabled: true, readOnlyMessage: 'Read only' }));
vi.mock('../../src/frontend/services/auditLog', () => ({ logAudit: vi.fn(async () => {}) }));

beforeEach(() => fake.docs.clear());

it('creates one registration and its claim together', async () => {
  const climb = { id: 'climb', title: 'Climb', dateLabel: '', location: '' };
  const user = { uid: 'member', email: 'member@example.test' };
  await register(climb, user, initialForm(), []);
  expect(fake.docs.get('registrationClaims/member/climbs/climb')).toEqual({ registrationId: 'new-registration' });
  expect(fake.docs.get('registrations/new-registration')).toMatchObject({ userId: 'member', climbId: 'climb' });
  await expect(register(climb, user, initialForm(), [])).rejects.toThrow('already have');
});

it('links a walk-in only when the account has no existing registration', async () => {
  fake.docs.set('users/member', { email: 'member@example.test' });
  fake.docs.set('registrations/walkin', { userId: null, climbId: 'climb' });
  await linkWalkIn('walkin', 'member');
  expect(fake.docs.get('registrationClaims/member/climbs/climb')).toEqual({ registrationId: 'walkin' });
  fake.docs.set('registrations/other', { userId: null, climbId: 'climb' });
  await expect(linkWalkIn('other', 'member')).rejects.toThrow('already has');
  expect(fake.docs.get('registrations/other')?.userId).toBeNull();
});
