import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import ReuseSelect from '../../src/frontend/components/admin/ReuseSelect';

describe('ReuseSelect', () => {
  it('copies the chosen earlier value in; hidden when there is nothing to offer', () => {
    const onPick = vi.fn();
    const { rerender } = render(<ReuseSelect id="r" disabled={false} onPick={onPick} options={[{ from: 'Pulag · 2026-02-01', value: 'A' }, { from: 'Pulag · 2025-03-01', value: 'B' }]} />);
    const copy = screen.getByRole('button', { name: 'Copy in' });
    expect(copy).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Start from an earlier climb to this mountain'), { target: { value: 'Pulag · 2025-03-01' } });
    fireEvent.click(copy);
    expect(onPick).toHaveBeenCalledWith('B');
    expect(copy).toBeDisabled(); // choice cleared: a second press can't copy a shifted option
    rerender(<ReuseSelect id="r" disabled={false} onPick={onPick} options={[]} />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
