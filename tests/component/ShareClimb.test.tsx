import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ShareClimb from '../../src/frontend/components/ShareClimb';
import type { ClimbDetail } from '../../src/frontend/data/climbDetail';

const storyImage = vi.fn(async (text: { tagline: string }) => text && new Blob(['png'], { type: 'image/png' }));
vi.mock('../../src/frontend/lib/storyImage', () => ({ storyImage: (text: { tagline: string }) => storyImage(text) }));

const climb = { id: 'c1', title: 'Mt. Pulag', dates: 'Dec 12–13', location: 'Benguet', type: 'Major' } as unknown as ClimbDetail;

// Waits for the story image (made or failed) to reach state before the tap, so tests don't race the render.
const imageSettled = () => act(async () => { await Promise.resolve(storyImage.mock.results[0].value).catch(() => undefined); });

function stubShare(share: (data: ShareData) => Promise<void>, canShare = true) {
  Object.assign(navigator, { share: vi.fn(share), canShare: vi.fn(() => canShare) });
}

afterEach(() => {
  Reflect.deleteProperty(navigator, 'share');
  Reflect.deleteProperty(navigator, 'canShare');
  storyImage.mockClear();
});

describe('ShareClimb Instagram story', () => {
  it('shares the ready image on the tap itself, file only', async () => {
    stubShare(async () => undefined);
    render(<ShareClimb climb={climb} />, { wrapper: MemoryRouter });
    await vi.waitFor(() => expect(storyImage).toHaveBeenCalled());
    await imageSettled();
    fireEvent.click(screen.getByRole('button', { name: 'Instagram story' }));
    expect(navigator.share).toHaveBeenCalledWith({ files: [expect.any(File)] });
    expect(storyImage.mock.calls[0][0].tagline).toBe('OPEN CLIMB · GUESTS WELCOME');
  });

  it('saves the image when the share sheet fails or cannot take files', async () => {
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    URL.createObjectURL = vi.fn(() => 'blob:x');
    URL.revokeObjectURL = vi.fn();
    stubShare(async () => { throw Object.assign(new Error('gesture'), { name: 'NotAllowedError' }); });
    render(<ShareClimb climb={climb} />, { wrapper: MemoryRouter });
    await vi.waitFor(() => expect(storyImage).toHaveBeenCalled());
    await imageSettled();
    fireEvent.click(screen.getByRole('button', { name: 'Instagram story' }));
    expect(await screen.findByText(/the image was saved/)).toBeInTheDocument();
    expect(click).toHaveBeenCalled();
    click.mockRestore();
  });

  it('offers the image on desktop without a share sheet', async () => {
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    URL.createObjectURL = vi.fn(() => 'blob:x');
    URL.revokeObjectURL = vi.fn();
    render(<ShareClimb climb={climb} />, { wrapper: MemoryRouter });
    await vi.waitFor(() => expect(storyImage).toHaveBeenCalled());
    await imageSettled();
    fireEvent.click(screen.getByRole('button', { name: 'Story image' }));
    expect(screen.getByText(/Image saved/)).toBeInTheDocument();
    click.mockRestore();
  });

  it('says so when the image cannot be drawn', async () => {
    storyImage.mockRejectedValueOnce(new Error('no canvas'));
    stubShare(async () => undefined);
    render(<ShareClimb climb={climb} />, { wrapper: MemoryRouter });
    await vi.waitFor(() => expect(storyImage).toHaveBeenCalled());
    await imageSettled();
    fireEvent.click(screen.getByRole('button', { name: 'Instagram story' }));
    expect(screen.getByText(/Couldn’t make the story image/)).toBeInTheDocument();
    expect(navigator.share).not.toHaveBeenCalled();
  });
});
