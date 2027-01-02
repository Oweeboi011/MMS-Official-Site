import { fireEvent, render, screen } from '@testing-library/react';
import ClimbPhotos from '../../src/frontend/components/ClimbPhotos';

describe('ClimbPhotos', () => {
  it('drops a photo whose link no longer loads instead of showing a broken box', () => {
    const { container } = render(<ClimbPhotos title="Mt. Apo" photos={[{ url: 'https://a.test/1.jpg' }, { url: 'https://b.test/gone.jpg' }]} />);
    fireEvent.error(container.querySelectorAll('img')[1]);
    expect(container.querySelectorAll('img')).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Open photo 1 of 1' })).toBeInTheDocument();
  });

  it('hides the section when no photo loads', () => {
    const { container } = render(<ClimbPhotos title="Mt. Apo" photos={[{ url: 'https://b.test/gone.jpg' }]} />);
    fireEvent.error(container.querySelector('img')!);
    expect(screen.queryByRole('heading', { name: 'Photos' })).not.toBeInTheDocument();
  });

  it('shows the caption under the photo and describes the open one with it', () => {
    render(<ClimbPhotos title="Duty" photos={[{ url: 'https://a.test/map.png', caption: 'Route map' }]} />);
    expect(screen.getByText('Route map')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Open photo 1 of 1: Route map' }));
    expect(screen.getByRole('img', { name: 'Route map' })).toHaveAttribute('src', 'https://a.test/map.png');
    expect(screen.getByRole('link', { name: /Full size/ })).toHaveAttribute('href', 'https://a.test/map.png');
  });

  it('keeps the open photo open when another one fails to load', () => {
    const { container } = render(<ClimbPhotos title="Duty" photos={[{ url: 'https://b.test/gone.jpg' }, { url: 'https://a.test/2.jpg', caption: 'Second' }]} />);
    fireEvent.click(screen.getByRole('button', { name: 'Open photo 2 of 2: Second' }));
    fireEvent.error(container.querySelector('.photo-grid img')!);
    expect(screen.getByRole('dialog', { name: 'Duty photo 1 of 1' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Second' })).toHaveAttribute('src', 'https://a.test/2.jpg');
  });
});
