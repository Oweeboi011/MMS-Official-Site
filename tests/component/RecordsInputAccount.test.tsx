import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import RecordsInput from '../../src/frontend/components/RecordsInput';
import { rowsFromForm, rowsToForm, type Column } from '../../src/frontend/data/records';

vi.mock('../../src/frontend/services/users', () => ({
  listUsers: () => Promise.resolve([{ uid: 'u1', email: 'ana@example.org', name: 'Ana Cruz' }, { uid: 'u2', email: 'nameless@example.org', name: '' }]),
}));

const columns: Column[] = [
  { key: 'uid', label: 'Account', kind: 'account', fills: 'name' },
  { key: 'name', label: 'Name', required: true, max: 120 },
];

describe('RecordsInput account column', () => {
  it('fills the name from the picked account, and keeps a typed name when the account has none', async () => {
    const onChange = vi.fn();
    render(<RecordsInput id="o" label="Officers" columns={columns} value={rowsToForm([{ uid: '', name: 'typed' }])} disabled={false} onChange={onChange} />);
    const select = screen.getByLabelText('Account, row 1');
    await screen.findByRole('option', { name: 'Ana Cruz (ana@example.org)' });
    fireEvent.change(select, { target: { value: 'u1' } });
    expect(rowsFromForm(onChange.mock.calls.at(-1)![0])).toEqual([{ uid: 'u1', name: 'Ana Cruz' }]);
    fireEvent.change(select, { target: { value: 'u2' } });
    expect(rowsFromForm(onChange.mock.calls.at(-1)![0])).toEqual([{ uid: 'u2', name: 'typed' }]);
  });
});
