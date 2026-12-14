import { render, screen } from '@testing-library/react';
import AccountSelect from '../../src/frontend/components/admin/AccountSelect';

vi.mock('../../src/frontend/services/users', () => ({ listUsers: () => Promise.reject(Object.assign(new Error('denied'), { code: 'permission-denied' })) }));
vi.mock('../../src/frontend/services/eventParticipants', () => ({ accountNames: async () => [{ uid: 'u1', name: 'Ana Cruz', member: true, stage: '' }] }));

describe('AccountSelect for officers who are not admins', () => {
  it('falls back to account names (no emails)', async () => {
    render(<AccountSelect label="Held by" value="" disabled={false} onChange={() => undefined} />);
    expect(await screen.findByRole('option', { name: 'Ana Cruz' })).toHaveValue('u1');
  });
});
