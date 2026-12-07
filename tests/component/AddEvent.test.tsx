import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import AddEvent from '../../src/frontend/components/AddEvent';

afterEach(() => localStorage.clear());

describe('AddEvent', () => {
  it('offers a training climb to admins only (session hint; the editor checks the real role)', () => {
    localStorage.setItem('mms.signedIn', 'admin');
    const { unmount } = render(<AddEvent day="2027-01-03" />);
    expect(screen.getByRole('button', { name: '+ Training climb' })).toBeInTheDocument();
    unmount();
    localStorage.setItem('mms.signedIn', 'member');
    render(<AddEvent day="2027-01-03" />);
    expect(screen.queryByRole('button', { name: '+ Training climb' })).toBeNull();
    expect(screen.getByRole('button', { name: '+ Add event' })).toBeInTheDocument();
  });
});
