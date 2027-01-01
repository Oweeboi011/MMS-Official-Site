import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import GearStillOut from '../../src/frontend/components/admin/GearStillOut';
import { listRows } from '../../src/frontend/services/siteData';

vi.mock('../../src/frontend/services/siteData', () => ({ listRows: vi.fn(), MAX_ROWS: 200 }));
const show = () => render(<MemoryRouter><GearStillOut people={['u1']} /></MemoryRouter>);
const tent = (...uids: string[]) => [{ id: 'g', data: { name: 'Tent', total: 3, holders: uids.map((uid) => ({ uid, name: uid.toUpperCase(), qty: '1' })) } }];

it('lists gear held by these people only', async () => {
  vi.mocked(listRows).mockResolvedValue(tent('u1', 'u2', 'u3'));
  show();
  expect(await screen.findByText('U1: Tent × 1')).toBeInTheDocument();
  expect(screen.queryByText(/U2|U3/)).not.toBeInTheDocument();
});

it('never says nobody holds any when the gear list was cut off', async () => {
  vi.mocked(listRows).mockResolvedValue(Array.from({ length: 200 }, () => tent('u3')[0]));
  show();
  expect(await screen.findByText(/first 200 gear items/)).toBeInTheDocument();
  expect(screen.queryByText(/hold any/)).not.toBeInTheDocument();
});

it('says when nobody holds any, and stays quiet for people who may not read gear', async () => {
  vi.mocked(listRows).mockResolvedValue(tent('u3'));
  const { unmount } = show();
  expect(await screen.findByText(/hold any/)).toBeInTheDocument();
  unmount();
  vi.mocked(listRows).mockRejectedValue(Object.assign(new Error('no'), { code: 'permission-denied' }));
  const { container } = show();
  await vi.waitFor(() => expect(listRows).toHaveBeenCalled());
  expect(container).toBeEmptyDOMElement();
});
