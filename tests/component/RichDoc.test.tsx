import { render, screen } from '@testing-library/react';
import RichDoc from '../../src/frontend/components/RichDoc';

describe('RichDoc', () => {
  it('renders paragraphs, line breaks, lists, bold, italic and https links as elements', () => {
    const { container } = render(<RichDoc text={'**Meet** at *6 AM*\nSee [map](https://maps.example.org/x)\n\n- Harness\n- Gloves\n\n[bad](http://x.org) <b>no</b>'} />);
    expect(screen.getByText('Meet').tagName).toBe('STRONG');
    expect(screen.getByText('6 AM').tagName).toBe('EM');
    expect(screen.getByRole('link', { name: 'map' })).toHaveAttribute('href', 'https://maps.example.org/x');
    expect(screen.getAllByRole('listitem').map((li) => li.textContent)).toEqual(['Harness', 'Gloves']);
    expect(container.querySelectorAll('br')).toHaveLength(1);
    expect(screen.queryByRole('link', { name: 'bad' })).toBeNull(); // http stays plain text
    expect(container.querySelector('b')).toBeNull(); // never HTML
    expect(container.textContent).toContain('<b>no</b>');
  });
});
