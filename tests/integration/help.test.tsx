import { fireEvent, screen } from '@testing-library/react';
import { renderAt } from '../helpers';

const who = vi.hoisted(() => ({ state: { status: 'signedIn', account: { uid: 'u1', email: 'o@x.com', role: 'member', emailVerified: true, groups: ['tcom'] as string[] } } as Record<string, unknown> }));
vi.mock('../../src/frontend/services/useAccount', () => ({ useAccount: () => who.state }));

describe('help page', () => {
  it('covers browsing, accounts and FAQs, and hides registration topics while registration is off', async () => {
    renderAt('/help');
    expect(await screen.findByRole('heading', { level: 1, name: 'How the site works' }, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Finding a climb' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Frequently asked questions' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Paying with GCash' })).not.toBeInTheDocument();
    expect(screen.getByText(/Registering and paying on this site open soon/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'help' })).toHaveAttribute('href', '/help');
  });

  it('shows the officer guide to officers', async () => {
    renderAt('/admin/help');
    expect(await screen.findByRole('heading', { level: 1, name: 'Officer guide' }, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Running registrations' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Checks and follow-ups' })).toHaveAttribute('href', '#checks');
    fireEvent.change(screen.getByLabelText('Search the guide'), { target: { value: 'who has gear' } });
    expect(screen.getByRole('heading', { name: 'Checks and follow-ups' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Running registrations' })).not.toBeInTheDocument();
  });

  it('hides the officer guide from guest accounts and visitors', async () => {
    const officer = who.state;
    who.state = { status: 'signedIn', account: { uid: 'g1', email: 'g@x.com', role: 'member', emailVerified: true, groups: [] } };
    renderAt('/admin/help');
    expect(await screen.findByText(/doesn’t have access to the officer guide/, {}, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Running registrations' })).not.toBeInTheDocument();
    who.state = { status: 'unconfigured' };
    renderAt('/admin/help');
    expect(await screen.findAllByText(/Sign in to see the officer guide/)).not.toHaveLength(0);
    who.state = officer;
  });
});
