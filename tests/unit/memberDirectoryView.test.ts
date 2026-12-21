import { buildDirectory } from '../../src/frontend/data/memberDirectory';
import { readDirectoryState, sortDirectory, writeDirectoryState } from '../../src/frontend/data/memberDirectoryView';
import type { UserRow } from '../../src/frontend/data/users';

const member = (uid: string, memberSince: number): UserRow => ({ uid, email: `${uid}@x.com`, name: uid, role: 'member', createdAt: 0, addedBy: 'self', canEmailMembers: false, groups: [],
  membership: { accountType: 'member', stage: 'trainee', memberSince, memberNo: '' } as never });

describe('members directory view', () => {
  it('keeps search and filters in the URL, defaults left out, junk ignored', () => {
    const state = readDirectoryState(new URLSearchParams('q=ana&view=members&batch=2015&sort=bogus'), ['all', 'members']);
    expect(state).toEqual({ text: 'ana', view: 'members', batch: '2015', stage: '', sort: 'name' });
    expect(writeDirectoryState(state).toString()).toBe('q=ana&view=members&batch=2015');
    expect(readDirectoryState(new URLSearchParams('view=nope'), ['all']).view).toBe('all');
  });
  it('sorts by batch, newest first; ties keep name order', () => {
    const rows = buildDirectory([member('ana', 2015), member('ben', 2024), member('cara', 2024)], [], []);
    expect(sortDirectory(rows, 'batch').map((r) => r.uid)).toEqual(['ben', 'cara', 'ana']);
    expect(sortDirectory(rows, 'name').map((r) => r.uid)).toEqual(['ana', 'ben', 'cara']);
  });
});
