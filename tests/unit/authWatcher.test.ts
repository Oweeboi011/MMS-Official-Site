import { watchAccount } from '../../src/frontend/services/auth';

const mocks = vi.hoisted(() => ({
  onAuthStateChanged: vi.fn(),
  getDoc: vi.fn(),
  setSignedInHint: vi.fn(),
}));
vi.mock('firebase/auth', () => ({ onAuthStateChanged: mocks.onAuthStateChanged }));
vi.mock('firebase/firestore/lite', () => ({ doc: vi.fn(), getDoc: mocks.getDoc }));
vi.mock('../../src/frontend/services/firebase', () => ({ firebase: () => ({ auth: {}, db: {} }) }));
vi.mock('../../src/frontend/lib/signedInHint', () => ({ setSignedInHint: mocks.setSignedInHint }));

it('does not publish a delayed account after the watcher is stopped', async () => {
  let onUser: ((user: object) => void) | undefined;
  let finishProfile: ((value: object) => void) | undefined;
  mocks.onAuthStateChanged.mockImplementation((_auth, callback) => {
    onUser = callback;
    return vi.fn();
  });
  mocks.getDoc.mockReturnValue(new Promise((resolve) => { finishProfile = resolve; }));
  const onChange = vi.fn();
  const stop = watchAccount(onChange, vi.fn());
  onUser?.({ uid: 'member', email: 'member@example.test', emailVerified: true });
  stop();
  finishProfile?.({ exists: () => true, data: () => ({ role: 'member' }) });
  await vi.waitFor(() => expect(mocks.getDoc).toHaveBeenCalledOnce());
  await Promise.resolve();
  expect(onChange).not.toHaveBeenCalled();
  expect(mocks.setSignedInHint).not.toHaveBeenCalled();
});
