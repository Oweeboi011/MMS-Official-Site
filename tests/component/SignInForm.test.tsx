import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import SignInForm from '../../src/frontend/components/SignInForm';

vi.mock('../../src/frontend/services/auth', () => ({ resetPassword: vi.fn(), signInWithEmail: vi.fn(), signInWithGoogle: vi.fn(), signUpWithEmail: vi.fn() }));

it('shows and hides the password, and says the rule when creating an account', () => {
  render(<MemoryRouter><SignInForm /></MemoryRouter>);
  const password = screen.getByLabelText('Password');
  expect(password).toHaveAttribute('type', 'password');
  fireEvent.click(screen.getByRole('button', { name: 'Show password' }));
  expect(password).toHaveAttribute('type', 'text');
  fireEvent.click(screen.getByRole('button', { name: 'Hide password' }));
  expect(password).toHaveAttribute('type', 'password');
  expect(screen.queryByText('At least 6 characters.')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /Create an account/ }));
  expect(password).toHaveAccessibleDescription('At least 6 characters.');
});
