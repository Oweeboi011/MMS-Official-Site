import { fireEvent, render, screen } from '@testing-library/react';
import ClimbPhotos from '../../src/frontend/components/ClimbPhotos';

describe('ClimbPhotos', () => {
  it('drops a photo whose link no longer loads instead of showing a broken box', () => {
    const { container } = render(<ClimbPhotos title="Mt. Apo" photos={['https://a.test/1.jpg', 'https://b.test/gone.jpg']} />);
    fireEvent.error(container.querySelectorAll('img')[1]);
    expect(container.querySelectorAll('img')).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Open photo 1 of 1' })).toBeInTheDocument();
  });

  it('hides the section when no photo loads', () => {
    const { container } = render(<ClimbPhotos title="Mt. Apo" photos={['https://b.test/gone.jpg']} />);
    fireEvent.error(container.querySelector('img')!);
    expect(screen.queryByRole('heading', { name: 'Photos' })).not.toBeInTheDocument();
  });
});
