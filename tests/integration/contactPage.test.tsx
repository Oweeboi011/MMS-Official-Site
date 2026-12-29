import { screen, within } from '@testing-library/react';
import { renderAt } from '../helpers';

const settings = vi.hoisted(() => ({ value: {} as Record<string, unknown> }));
vi.mock('../../src/frontend/services/useAccount', () => ({ useAccount: () => ({ status: 'signedOut' }) }));
vi.mock('../../src/frontend/services/inquiry', () => ({ inquiriesOpen: true, sendInquiry: vi.fn() }));
vi.mock('../../src/frontend/services/useSiteData', async (orig) => {
  const real = await orig<typeof import('../../src/frontend/services/useSiteData')>();
  return { ...real, useSiteSettings: () => ({ ...real.useSiteSettings(), ...settings.value }) };
});

describe('contact page', () => {
  it('shows the contact details admins set, and the message form', async () => {
    settings.value = { membershipEmail: 'hello@mms.test', contactName: 'Ana', contactPhone: '0917 000 0000', socials: [{ label: 'Facebook', href: 'https://facebook.com/mms' }] };
    renderAt('/about/contact');
    await screen.findByRole('heading', { name: 'Send us a message' }, { timeout: 5000 });
    const page = within(screen.getByRole('main')); // the footer repeats these links
    expect(page.getByRole('link', { name: 'hello@mms.test' })).toHaveAttribute('href', 'mailto:hello@mms.test');
    expect(page.getByRole('link', { name: 'Ana · 0917 000 0000' })).toHaveAttribute('href', 'tel:09170000000');
    expect(page.getByRole('link', { name: 'Facebook' })).toHaveAttribute('href', 'https://facebook.com/mms');
    expect((await screen.findAllByRole('link', { name: 'Contact us' })).length).toBeGreaterThan(0); // footer
  });

  it('still offers the message form when no details are set', async () => {
    settings.value = { membershipEmail: '', contactPhone: '', socials: [] };
    renderAt('/about/contact');
    expect(await screen.findByText(/Send us a message below/, {}, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Send us a message' })).toBeInTheDocument();
  });
});
