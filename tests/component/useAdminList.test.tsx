import { act, renderHook, waitFor } from '@testing-library/react';
import { useAdminList } from '../../src/frontend/components/admin/useAdminList';

interface Row { id: string; status: string }
const server: Row[] = [{ id: 'a', status: 'todo' }];
const load = () => Promise.resolve(server.map((r) => ({ ...r })));
const move = (rows: Row[]) => rows.map((r) => ({ ...r, status: 'done' }));

describe('useAdminList quick', () => {
  it('shows the change at once, without locking, and reloads when the save ends', async () => {
    const { result } = renderHook(() => useAdminList(load));
    await waitFor(() => expect(result.current.rows).not.toBeNull());
    let finish = () => {};
    let done: Promise<void> = Promise.resolve();
    act(() => { done = result.current.quick(move, () => new Promise<void>((r) => { finish = r; })); });
    expect(result.current.rows?.[0].status).toBe('done');
    expect(result.current.busy).toBe(false);
    await act(async () => { await result.current.refresh(); }); // skipped while a save is pending
    expect(result.current.rows?.[0].status).toBe('done');
    finish();
    await act(async () => { await done; });
    expect(result.current.rows?.[0].status).toBe('todo'); // server data wins after the save
    expect(result.current.message).toBe('Saved.');
  });

  it('puts the row back and says so when the save fails', async () => {
    const { result } = renderHook(() => useAdminList(load));
    await waitFor(() => expect(result.current.rows).not.toBeNull());
    await act(async () => { await result.current.quick(move, () => Promise.reject(new Error('denied'))); });
    expect(result.current.rows?.[0].status).toBe('todo');
    expect(result.current.message).toBe('Not saved: denied');
  });
});
