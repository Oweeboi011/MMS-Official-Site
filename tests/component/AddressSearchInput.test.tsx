import { fireEvent, render, screen } from '@testing-library/react';
import AddressSearchInput from '../../src/frontend/components/AddressSearchInput';

describe('AddressSearchInput', () => {
  it('keeps what is typed while the address is still behind, then follows it', () => {
    const typed: string[] = [];
    const box = (value: string) => <AddressSearchInput aria-label="Search" value={value} onChange={(t) => typed.push(t)} />;
    const { rerender } = render(box(''));
    const input = screen.getByLabelText('Search');
    fireEvent.change(input, { target: { value: 'b' } });
    fireEvent.change(input, { target: { value: 'be' } });
    rerender(box('b')); // the router catching up
    expect(input).toHaveValue('be');
    expect(typed).toEqual(['b', 'be']);
    fireEvent.blur(input);
    rerender(box('')); // a link cleared the search
    expect(input).toHaveValue('');
  });
});
