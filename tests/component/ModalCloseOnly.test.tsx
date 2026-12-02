import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import Modal from '../../src/frontend/components/Modal';

describe('Modal closes only with Close', () => {
  it('ignores Escape (cancel) and backdrop clicks', () => {
    const onClose = vi.fn();
    render(<Modal title="Edit climb" onClose={onClose}><p>Form</p></Modal>);
    const dialog = screen.getByRole('dialog', { hidden: true });
    const cancel = new Event('cancel', { cancelable: true });
    fireEvent(dialog, cancel);
    expect(cancel.defaultPrevented).toBe(true);
    fireEvent.click(dialog);
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Close', hidden: true }));
    expect(onClose).toHaveBeenCalled();
  });
});
