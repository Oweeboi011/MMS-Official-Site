import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import ClimbOfficers from '../../src/frontend/components/ClimbOfficers';
import { toClimbDetail } from '../../src/frontend/data/climbDetail';
import { setSignedInHint } from '../../src/frontend/lib/signedInHint';

const climb = toClimbDetail({ title: 'Mt. Pulag', status: 'open', officers: [{ role: 'Team leader', name: 'Ana Cruz', uid: 'u1' }, { role: 'Sweeper', name: 'Ben Lim' }] }, new Date('2026-11-01T00:00:00Z'))!;

describe('ClimbOfficers', () => {
  afterEach(() => setSignedInHint(false));

  it('opens a profile with the officer’s role, and asks guests to sign in for the photo', async () => {
    render(<ClimbOfficers officers={climb.officers} title={climb.title} dates={climb.dates} />);
    fireEvent.click(screen.getByRole('button', { name: /Ana Cruz/ }));
    const card = await screen.findByRole('dialog', { name: "Ana Cruz's profile" });
    expect(within(card).getByText(/^Team leader · Mt. Pulag/)).toBeInTheDocument();
    expect(within(card).getByText('Sign in to see their photo.')).toBeInTheDocument();
  });

  it('says nothing about photos for an officer without an account', async () => {
    setSignedInHint(false);
    render(<ClimbOfficers officers={climb.officers} title={climb.title} dates={climb.dates} />);
    fireEvent.click(screen.getByRole('button', { name: /Ben Lim/ }));
    await screen.findByRole('dialog', { name: "Ben Lim's profile" });
    expect(screen.queryByText('Sign in to see their photo.')).toBeNull();
  });
});
