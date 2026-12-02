import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import PosterField from '../../src/frontend/components/admin/PosterField';

const def = { key: 'gcashQrUrl', label: 'GCash / QR Ph code', type: 'image' as const, max: 500 };

describe('PosterField for other images', () => {
  it('names the image it uploads (GCash QR) and is not the editor banner', () => {
    const { container } = render(<PosterField def={def} value="" noun="QR code" onChange={vi.fn()} onUpload={vi.fn()} />);
    expect(screen.getByText('Upload QR code')).toBeInTheDocument();
    expect(container.querySelector('.is-banner')).toBeNull();
  });

  it('the poster is the banner', () => {
    const { container } = render(<PosterField def={{ ...def, key: 'poster' }} value="" banner onChange={vi.fn()} onUpload={vi.fn()} />);
    expect(screen.getByText('Upload poster')).toBeInTheDocument();
    expect(container.querySelector('.is-banner')).not.toBeNull();
  });
});
