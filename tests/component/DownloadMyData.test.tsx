import { fireEvent, render, screen } from '@testing-library/react';
import DownloadMyData from '../../src/frontend/components/DownloadMyData';
import { downloadFile } from '../../src/frontend/lib/download';
import { loadMyData } from '../../src/frontend/services/myData';

vi.mock('../../src/frontend/lib/download', () => ({ downloadFile: vi.fn() }));
vi.mock('../../src/frontend/services/myData', () => ({ loadMyData: vi.fn() }));

it('says why a download failed, saves nothing, then downloads on retry', async () => {
  vi.mocked(loadMyData).mockRejectedValueOnce(new Error('Offline')).mockResolvedValueOnce({ account: { name: 'Ana' } });
  render(<DownloadMyData uid="u1" />);
  const button = screen.getByRole('button', { name: 'Download my data' });
  fireEvent.click(button);
  expect(await screen.findByRole('alert')).toHaveTextContent('Offline');
  expect(downloadFile).not.toHaveBeenCalled();
  fireEvent.click(button);
  expect(await screen.findByRole('status')).toHaveTextContent('Downloaded.');
  expect(vi.mocked(downloadFile).mock.calls[0][1][0]).toContain('Ana');
  expect(loadMyData).toHaveBeenLastCalledWith('u1');
});
