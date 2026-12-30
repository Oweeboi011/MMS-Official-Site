import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import ConfirmButton from '../../src/frontend/components/ConfirmButton';

it('inside a form: asks first, acts once, and never submits that form', async () => {
  const outer = vi.fn((e: { preventDefault: () => void }) => e.preventDefault());
  const action = vi.fn(async () => {});
  render(<form onSubmit={outer}><ConfirmButton label="Remove" title="Remove it?" confirm="Yes" action={action}><p>Gone for good.</p></ConfirmButton></form>);
  fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
  expect(screen.getByRole('dialog', { name: 'Remove it?' }).closest('form')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(action).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
  fireEvent.click(screen.getByRole('button', { name: 'Yes' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(action).toHaveBeenCalledTimes(1);
  expect(outer).not.toHaveBeenCalled();
});
