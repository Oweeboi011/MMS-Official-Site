import { render, renderHook, screen, waitFor } from '@testing-library/react';
import PayTo from '../../src/frontend/components/PayTo';
import { useClimbPayTo } from '../../src/frontend/services/useClimbPayTo';

const load = vi.hoisted(() => vi.fn());
const mms = { name: 'MMS Treasury', number: '0900', qrUrl: '' };
vi.mock('../../src/frontend/services/climbPrivate', () => ({ loadClimbPayTo: load }));
vi.mock('../../src/frontend/services/useSiteData', () => ({ useSiteSettings: () => ({ payTo: mms }) }));
const own = { name: 'Climb lead', number: '0917', qrUrl: '' };

describe('where a climb is paid', () => {
  beforeEach(() => { load.mockReset(); });

  it('uses the public details while the climb still has them', () => {
    const { result } = renderHook(() => useClimbPayTo({ id: 'c1', payTo: own }));
    expect(result.current).toEqual(own);
    expect(load).not.toHaveBeenCalled();
  });

  it('reads a finished climb’s details from its private record', async () => {
    load.mockResolvedValue(own);
    const { result } = renderHook(() => useClimbPayTo({ id: 'c1', payTo: null }));
    expect(result.current).toBeUndefined();
    await waitFor(() => expect(result.current).toEqual(own));
  });

  it('falls back to the MMS account only when it knows the climb has none', async () => {
    load.mockResolvedValue(null);
    const { result } = renderHook(() => useClimbPayTo({ id: 'c1', payTo: null }));
    await waitFor(() => expect(result.current).toBeNull());
    load.mockRejectedValue(new Error('offline'));
    const failed = renderHook(() => useClimbPayTo({ id: 'c2', payTo: null }));
    await waitFor(() => expect(failed.result.current).toBe('failed'));
  });

  it('never shows another account while loading or after a failure', () => {
    const { rerender } = render(<PayTo pay={undefined} what="climb" />);
    expect(screen.queryByText('MMS Treasury')).not.toBeInTheDocument();
    rerender(<PayTo pay="failed" what="climb" />);
    expect(screen.getByRole('alert')).toHaveTextContent('ask the climb officers where to pay');
    expect(screen.queryByText('MMS Treasury')).not.toBeInTheDocument();
    rerender(<PayTo pay={null} what="climb" />);
    expect(screen.getByText('MMS Treasury')).toBeInTheDocument();
  });
});
