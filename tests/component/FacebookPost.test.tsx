import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ClimbAside from '../../src/frontend/components/ClimbAside';
import EventAside from '../../src/frontend/components/EventAside';
import FacebookPost from '../../src/frontend/components/FacebookPost';
import { toClimbDetail } from '../../src/frontend/data/climbDetail';

const clipboard = (writeText: (t: string) => Promise<void>) => Object.assign(navigator, { clipboard: { writeText: vi.fn(writeText) } });

const saved = vi.hoisted(() => ({ facebookGroups: [] as unknown[] | null }));
vi.mock('../../src/frontend/services/useSiteData', async (original) => ({ ...await original<object>(), useSiteSettings: () => saved }));
const useClimb = vi.hoisted(() => vi.fn());
vi.mock('../../src/frontend/services/useClimb', () => ({ useClimb }));
vi.mock('../../src/frontend/services/useSignedIn', () => ({ useSignedIn: () => ({ uid: 'a', admin: true, member: true, editor: false }) }));

describe('Post to Facebook groups', () => {
  it('shows no groups while settings load, and keeps edits when the page address settles', () => {
    saved.facebookGroups = null;
    const { rerender } = render(<FacebookPost text={"Pulag\n\nold link"} sections={[]} />);
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'my words' } });
    rerender(<FacebookPost text={"Pulag\n\nnew link"} sections={[]} />);
    expect(screen.getByRole('textbox')).toHaveValue('my words');
    saved.facebookGroups = [];
  });

  it('links a climb on the official site and offers nothing for a postponed one', async () => {
    const climb = toClimbDetail({ title: 'Mt. Pulag', status: 'open', type: 'major', startDate: new Date('2099-02-06') }, new Date())!;
    const page = (c: typeof climb) => <MemoryRouter initialEntries={['/climbs/mt-pulag']}><ClimbAside climb={c} id="c1" registered={null} /></MemoryRouter>;
    const { rerender } = render(page(climb));
    expect(((await screen.findByRole('textbox')) as HTMLTextAreaElement).value).toContain('registration: https://www.metropolitanms.org/climbs/mt-pulag');
    rerender(page({ ...climb, postponed: true }));
    expect(screen.queryByText('Post to Facebook groups')).not.toBeInTheDocument();
  });

  it('waits for the linked Training record, then says members only', async () => {
    const event = { start: '2099-02-06', title: 'First aid', kind: 'Training', course: 'first-aid', entryId: 'e1', trainingRecordId: 't1' };
    const page = () => <MemoryRouter><EventAside event={{ ...event }} course="First Aid" who={{ uid: null, admin: true, member: true, editor: false }} onEdit={vi.fn()} /></MemoryRouter>;
    useClimb.mockReturnValue(undefined);
    const { rerender } = render(page());
    expect(screen.queryByText('Post to Facebook groups')).not.toBeInTheDocument();
    useClimb.mockReturnValue(toClimbDetail({ status: 'open', type: 'training', startDate: new Date('2099-02-06') }, new Date()));
    rerender(page());
    expect(((await screen.findByRole('textbox')) as HTMLTextAreaElement).value).toContain('MMS members only');
  });

  it('copies the edited text and opens each group in a new tab', async () => {
    clipboard(async () => undefined);
    render(<FacebookPost text={"Mt. Pulag\n\nlink"} sections={[]} />);
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Mt. Pulag, join us' } });
    fireEvent.click(screen.getByRole('button', { name: 'Copy post' }));
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith('Mt. Pulag, join us');
    expect(await screen.findByText(/^Copied/)).toBeInTheDocument();
    const links = screen.getAllByRole('link');
    expect(links.map((l) => l.getAttribute('href'))).toEqual(['https://www.facebook.com/groups/459827210733811', 'https://www.facebook.com/groups/1045118335984744']);
    expect(links[0]).toHaveAttribute('target', '_blank');
  });

  it('adds and drops parts by tick box, and locks them while the text has changes', () => {
    render(<FacebookPost text={'Pulag\n\nlink'} sections={[{ label: 'About', text: 'ABOUT', on: true }, { label: 'Fees', text: 'FEES', on: false }]} />);
    const box = screen.getByRole('textbox');
    expect(box).toHaveValue('Pulag\n\nlink\n\nABOUT');
    fireEvent.click(screen.getByLabelText('Fees'));
    fireEvent.click(screen.getByLabelText('About'));
    expect(box).toHaveValue('Pulag\n\nlink\n\nFEES');
    fireEvent.change(box, { target: { value: 'mine' } });
    expect(screen.getByLabelText('Fees')).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Undo my changes' }));
    expect(box).toHaveValue('Pulag\n\nlink\n\nFEES');
    expect(screen.getByLabelText('Fees')).toBeEnabled();
  });

  it('saves the poster to add to the post, and says so when it can’t', async () => {
    const save = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    Object.assign(URL, { createObjectURL: () => 'blob:x', revokeObjectURL: () => undefined });
    vi.stubGlobal('fetch', vi.fn(async () => new Response(new Blob(['x'], { type: 'image/jpeg' }))));
    render(<FacebookPost text={'Pulag\n\nlink'} sections={[]} poster="https://img.test/p" />);
    fireEvent.click(screen.getByRole('button', { name: 'Save poster' }));
    expect(await screen.findByText(/^Poster saved/)).toBeInTheDocument();
    expect(save).toHaveBeenCalledOnce();
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('offline'); }));
    fireEvent.click(screen.getByRole('button', { name: 'Save poster' }));
    expect(await screen.findByText(/Couldn’t save the poster/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /^Open poster/ })).toHaveAttribute('href', 'https://img.test/p');
    vi.unstubAllGlobals();
    save.mockRestore();
  });

  it('re-reads the page on coming back to the tab, and says when that fails', async () => {
    const refresh = vi.fn(async () => undefined as void);
    const { unmount } = render(<FacebookPost text={'Pulag'} sections={[]} refresh={refresh} />);
    expect(refresh).not.toHaveBeenCalled();
    fireEvent(document, new Event('visibilitychange'));
    expect(refresh).toHaveBeenCalledOnce();
    refresh.mockRejectedValueOnce(new Error('offline'));
    fireEvent(document, new Event('visibilitychange'));
    expect(await screen.findByText(/Couldn’t check for newer changes/)).toBeInTheDocument();
    fireEvent(document, new Event('visibilitychange'));
    await waitFor(() => expect(screen.queryByText(/Couldn’t check/)).not.toBeInTheDocument());
    unmount();
    fireEvent(document, new Event('visibilitychange'));
    expect(refresh).toHaveBeenCalledTimes(3);
  });

  it('shows published changes at once, and warns when your own text is older than the page', () => {
    const { rerender } = render(<FacebookPost text={'Jan 8'} sections={[]} />);
    const box = screen.getByRole('textbox');
    rerender(<FacebookPost text={'Jan 9'} sections={[]} />);
    expect(box).toHaveValue('Jan 9');
    fireEvent.change(box, { target: { value: 'Jan 9, join us' } });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    rerender(<FacebookPost text={'Jan 10'} sections={[]} />);
    expect(box).toHaveValue('Jan 9, join us');
    expect(screen.getByRole('alert')).toHaveTextContent('This page changed after you edited the text');
    fireEvent.click(screen.getByRole('button', { name: 'Undo my changes' }));
    expect(box).toHaveValue('Jan 10');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('says so when copying is refused', async () => {
    clipboard(async () => { throw new Error('denied'); });
    render(<FacebookPost text={"Mt. Pulag\n\nlink"} sections={[]} />);
    fireEvent.click(screen.getByRole('button', { name: 'Copy post' }));
    expect(await screen.findByText(/Couldn’t copy/)).toBeInTheDocument();
    Object.assign(navigator, { clipboard: undefined });
    fireEvent.click(screen.getByRole('button', { name: 'Copy post' }));
    expect(await screen.findByText(/Couldn’t copy/)).toBeInTheDocument();
  });

  it('shows on events for admins only, as a recap once over, and never on a sample one', async () => {
    const event = { start: '2099-02-06', title: 'Tree planting', kind: 'Outreach', entryId: 'e1' };
    const page = (e: typeof event | Omit<typeof event, 'entryId'>, admin: boolean) =>
      <MemoryRouter><EventAside event={e} course="" who={{ uid: 'a', admin, member: true, editor: false }} onEdit={vi.fn()} /></MemoryRouter>;
    const { rerender } = render(page(event, true));
    expect(((await screen.findByRole('textbox')) as HTMLTextAreaElement).value).toContain('📌 Tree planting');
    rerender(page({ ...event, start: '2020-02-06', entryId: 'e2' }, true));
    expect(((await screen.findByRole('textbox')) as HTMLTextAreaElement).value).toContain('✅ Completed');
    for (const [e, admin] of [[event, false], [{ start: '2099-02-06', title: 'Sample', kind: 'Outreach' }, true]] as const) {
      rerender(page(e, admin));
      expect(screen.queryByText('Post to Facebook groups')).not.toBeInTheDocument();
    }
  });
});
