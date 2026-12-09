import { fireEvent, render, screen } from '@testing-library/react';
import UploadProgress from '../../src/frontend/components/UploadProgress';
import PosterField from '../../src/frontend/components/admin/PosterField';

const def = { key: 'qr', label: 'GCash QR', type: 'image' as const, max: 500 };
const png = new File(['x'], 'qr.png', { type: 'image/png' });

describe('upload progress and errors', () => {
  it('shows the percentage, nothing when idle', () => {
    const { rerender } = render(<UploadProgress value={0.42} label="Uploading QR" />);
    expect(screen.getByLabelText('Uploading QR')).toHaveAttribute('value', '42');
    expect(screen.getByText('Uploading QR… 42%')).toBeInTheDocument();
    rerender(<UploadProgress value={null} />);
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
  });

  it('shows progress while uploading, then success', async () => {
    const done: ((url: string) => void)[] = [];
    const onChange = vi.fn();
    render(<PosterField def={def} value="" onChange={onChange} noun="QR code" onUpload={(_f, p) => { p?.(0.5); return new Promise((r) => { done.push(r); }); }} />);
    fireEvent.change(screen.getByLabelText('Upload QR code'), { target: { files: [png] } });
    expect(await screen.findByText('Uploading QR code… 50%')).toBeInTheDocument();
    done[0]('https://x/qr.png');
    expect(await screen.findByText(/✓ QR code uploaded/)).toBeInTheDocument();
    expect(onChange).toHaveBeenCalledWith('https://x/qr.png');
  });

  it('says why it failed', async () => {
    render(<PosterField def={def} value="" onChange={vi.fn()} noun="QR code" onUpload={() => Promise.reject(Object.assign(new Error('x'), { code: 'storage/unauthorized' }))} />);
    fireEvent.change(screen.getByLabelText('Upload QR code'), { target: { files: [png] } });
    expect(await screen.findByRole('alert')).toHaveTextContent(/Upload failed\. Storage refused it/);
  });
});
