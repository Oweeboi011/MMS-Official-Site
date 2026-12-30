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

it('keeps Close off while it works, then shows why it failed', async () => {
  let fail: (e: Error) => void = () => {};
  render(<ConfirmButton label="Remove" title="Remove it?" confirm="Yes" action={() => new Promise<void>((_ok, no) => { fail = no; })}><p>Sure?</p></ConfirmButton>);
  fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
  fireEvent.click(screen.getByRole('button', { name: 'Yes' }));
  expect(screen.getByRole('button', { name: 'Close' })).toBeDisabled();
  fail(new Error('Offline'));
  expect(await screen.findByRole('alert')).toHaveTextContent('Not done: Offline');
  expect(screen.getByRole('button', { name: 'Close' })).toBeEnabled();
});
