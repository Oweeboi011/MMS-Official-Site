import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import InquiryForm from '../../src/frontend/components/InquiryForm';
import type { AccountState } from '../../src/frontend/services/useAccount';

const sendInquiry = vi.fn(async () => undefined);
vi.mock('../../src/frontend/services/inquiry', () => ({ inquiriesOpen: true, sendInquiry: (...a: unknown[]) => sendInquiry(...(a as [])) }));
let account: AccountState = { status: 'signedOut' };
vi.mock('../../src/frontend/services/useAccount', () => ({ useAccount: () => account }));

describe('InquiryForm (account first)', () => {
  it('asks a signed-out visitor to create a free account before messaging', () => {
    account = { status: 'signedOut' };
    render(<MemoryRouter><InquiryForm /></MemoryRouter>);
    expect(screen.getByRole('link', { name: 'Create a free account' })).toHaveAttribute('href', '/account/sign-in?new=1');
    expect(screen.queryByRole('button', { name: 'Send' })).not.toBeInTheDocument();
  });

  it('starts from the account, asks for what is missing, then sends under that account', async () => {
    account = { status: 'signedIn', account: { uid: 'u1', email: 'ana@example.com', name: 'Ana', profileName: '', role: 'member', emailVerified: true, groups: [] } } as AccountState;
    render(<MemoryRouter><InquiryForm /></MemoryRouter>);
    expect(screen.getByLabelText('Email')).toHaveValue('ana@example.com');
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Write your question');
    fireEvent.change(screen.getByLabelText('Message'), { target: { value: 'How do I join?' } });
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
    expect(await screen.findByText(/Thank you/)).toBeInTheDocument();
    expect(sendInquiry).toHaveBeenCalledWith(expect.objectContaining({ name: 'Ana', email: 'ana@example.com' }), 'u1');
  });
});
