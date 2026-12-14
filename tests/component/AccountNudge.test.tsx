import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import AccountNudge from '../../src/frontend/components/AccountNudge';
import SignInForm from '../../src/frontend/components/SignInForm';

describe('account nudges', () => {
  it('says why a free account helps and links to Create account', () => {
    render(<MemoryRouter><AccountNudge back="/climbs/c1" /></MemoryRouter>);
    expect(screen.getByText('Register in a few taps.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Create a free account' })).toHaveAttribute('href', '/account/sign-in?new=1');
  });

  it('opens Create account with the email handed over in state, never the URL', () => {
    render(<MemoryRouter initialEntries={[{ pathname: '/account/sign-in', state: { email: 'ana@example.test' } }]}><SignInForm /></MemoryRouter>);
    expect(screen.getByLabelText('Email')).toHaveValue('ana@example.test');
    expect(screen.getByRole('button', { name: 'Create account' })).toBeInTheDocument();
    expect(screen.getByText('Register in a few taps.')).toBeInTheDocument();
  });

  it('?new=1 starts on Create account', () => {
    render(<MemoryRouter initialEntries={['/account/sign-in?new=1']}><SignInForm /></MemoryRouter>);
    expect(screen.getByRole('button', { name: 'Create account' })).toBeInTheDocument();
  });
});
