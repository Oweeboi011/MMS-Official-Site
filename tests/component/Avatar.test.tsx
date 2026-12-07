import { render, screen } from '@testing-library/react';
import Avatar from '../../src/frontend/components/Avatar';
import { setSignedInHint } from '../../src/frontend/lib/signedInHint';

vi.mock('../../src/frontend/services/memberPhotos', () => ({ memberPhotoUrl: async (uid: string) => (uid === 'ana' ? 'https://x.org/ana.jpg' : '') }));

describe('Avatar', () => {
  afterEach(() => setSignedInHint(false));

  it('shows a shared photo to signed-in viewers, initials otherwise', async () => {
    setSignedInHint(true, 'member');
    const { container } = render(<><Avatar uid="ana" name="Ana Cruz" /><Avatar uid="ben" name="Ben Reyes" /></>);
    await vi.waitFor(() => expect(container.querySelector('img')).toHaveAttribute('src', 'https://x.org/ana.jpg'));
    expect(screen.getByText('BR')).toBeInTheDocument();
  });

  it('never looks up a photo for a room or a signed-out viewer', async () => {
    const { container } = render(<><Avatar uid="ana" name="Ana Cruz" /><Avatar uid="ana" name="ExeCom" photo={false} /></>);
    await new Promise((r) => setTimeout(r, 20));
    expect(container.querySelector('img')).toBeNull();
  });
});
