import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import TraineeSearch from '../../src/frontend/components/TraineeSearch';

vi.mock('../../src/frontend/services/eventParticipants', () => ({
  accountNames: () => Promise.resolve([
    { uid: 'u1', name: 'Ana Cruz', member: true, stage: 'trainee' },
    { uid: 'u2', name: 'Anabel Reyes', member: false, stage: '' },
    { uid: 'u3', name: 'Ben Santos', member: true, stage: 'full' },
  ]),
}));

describe('TraineeSearch', () => {
  it('finds accounts by name, skips ones already listed, and can add a name without an account', async () => {
    const onAdd = vi.fn();
    render(<TraineeSearch taken={['u2']} onAdd={onAdd} />);
    const box = screen.getByLabelText('Add a trainee');
    fireEvent.focus(box);
    fireEvent.change(box, { target: { value: 'ana' } });
    fireEvent.click(await screen.findByRole('button', { name: 'Ana Cruz · Trainee' }));
    expect(onAdd).toHaveBeenCalledWith('Ana Cruz', 'u1');
    expect(screen.queryByRole('button', { name: /Anabel/ })).toBeNull();
    fireEvent.change(box, { target: { value: 'Walk In' } });
    fireEvent.click(await screen.findByRole('button', { name: 'Add “Walk In” without an account' }));
    expect(onAdd).toHaveBeenLastCalledWith('Walk In', '');
  });
});
