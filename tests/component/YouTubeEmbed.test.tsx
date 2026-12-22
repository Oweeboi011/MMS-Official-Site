import { fireEvent, render, screen } from '@testing-library/react';
import RichDoc from '../../src/frontend/components/RichDoc';

describe('YouTube in officer text', () => {
  it('shows a play button for a link on its own line, and loads the player only on click', () => {
    const { container } = render(<RichDoc text={'Highlights:\nhttps://youtu.be/dQw4w9WgXcQ\n\nMore soon.'} />);
    expect(container.querySelector('iframe')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Play video: Video' }));
    expect(container.querySelector('iframe')?.getAttribute('src')).toContain('youtube-nocookie.com/embed/dQw4w9WgXcQ');
    expect(screen.getByText('Highlights:')).toBeInTheDocument();
  });
});
