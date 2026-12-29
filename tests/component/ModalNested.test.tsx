import { fireEvent, render, screen } from '@testing-library/react';
import { createPortal } from 'react-dom';
import { expect, it, vi } from 'vitest';
import Modal from '../../src/frontend/components/Modal';

it('closing a dialog opened from another one keeps the first open', () => {
  const outer = vi.fn();
  const inner = vi.fn();
  render(<Modal title="Edit climb" onClose={outer}>{createPortal(<Modal title="Edit expenses" onClose={inner}>Rows</Modal>, document.body)}</Modal>);
  fireEvent(screen.getByRole('dialog', { name: 'Edit expenses' }), new Event('close')); // what a browser sends on close()
  expect(inner).toHaveBeenCalledOnce();
  expect(outer).not.toHaveBeenCalled();
  fireEvent(screen.getByRole('dialog', { name: 'Edit climb' }), new Event('close'));
  expect(outer).toHaveBeenCalledOnce();
});
