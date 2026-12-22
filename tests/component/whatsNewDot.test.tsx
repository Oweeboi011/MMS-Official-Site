import { renderHook, waitFor } from '@testing-library/react';
import { useWhatsNewDot } from '../../src/frontend/services/useWhatsNewDot';

const publishedNotes = vi.fn();
vi.mock('../../src/frontend/services/releaseNotes', () => ({ publishedNotes: (n: number) => publishedNotes(n) }));

beforeEach(() => { sessionStorage.clear(); localStorage.clear(); publishedNotes.mockReset(); });

describe('useWhatsNewDot', () => {
  it('shows when a note is newer than this browser last saw, and reads once per session', async () => {
    publishedNotes.mockResolvedValue([{ publishedAt: 200 }]);
    const { result } = renderHook(() => useWhatsNewDot(true, '/'));
    await waitFor(() => expect(result.current).toBe(true));
    renderHook(() => useWhatsNewDot(true, '/account/climbs'));
    expect(publishedNotes).toHaveBeenCalledTimes(1);
  });

  it('stays hidden when signed out, on the What’s new page, or when nothing is new', async () => {
    publishedNotes.mockResolvedValue([{ publishedAt: 200 }]);
    expect(renderHook(() => useWhatsNewDot(false, '/')).result.current).toBe(false);
    expect(publishedNotes).not.toHaveBeenCalled();
    const onPage = renderHook(() => useWhatsNewDot(true, '/account/whats-new'));
    await waitFor(() => expect(publishedNotes).toHaveBeenCalled());
    expect(onPage.result.current).toBe(false);
    sessionStorage.clear();
    publishedNotes.mockResolvedValue([]);
    const none = renderHook(() => useWhatsNewDot(true, '/'));
    await waitFor(() => expect(sessionStorage.getItem('mms:latestNoteAt')).toBe('-1'));
    expect(none.result.current).toBe(false);
  });
});
