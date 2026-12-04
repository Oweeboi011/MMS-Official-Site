import { describe, expect, it } from 'vitest';
import { link, toggleList, wrap } from '../../src/frontend/lib/richEdit';

describe('rich text toolbar edits', () => {
  it('wraps the selection in bold or italic, unwraps it again, and inserts a placeholder when nothing is selected', () => {
    expect(wrap('Meet at 6', 8, 9, '**', 'bold')).toEqual({ text: 'Meet at **6**', start: 10, end: 11 });
    expect(wrap('Meet at **6**', 10, 11, '**', 'bold')).toEqual({ text: 'Meet at 6', start: 8, end: 9 });
    expect(wrap('Go ', 3, 3, '*', 'italic text')).toEqual({ text: 'Go *italic text*', start: 4, end: 15 });
  });

  it('turns the selected lines into a list, and back', () => {
    const on = toggleList('Bring:\nHarness\nGloves', 9, 18);
    expect(on.text).toBe('Bring:\n- Harness\n- Gloves');
    expect(toggleList(on.text, on.start, on.end).text).toBe('Bring:\nHarness\nGloves');
  });

  it('makes a link with the address selected', () => {
    const r = link('See map', 4, 7);
    expect(r.text).toBe('See [map](https://)');
    expect(r.text.slice(r.start, r.end)).toBe('https://');
  });
});
