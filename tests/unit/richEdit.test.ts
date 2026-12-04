import { describe, expect, it } from 'vitest';
import { link, toggleList, wrap } from '../../src/frontend/lib/richEdit';

describe('rich text toolbar edits', () => {
  it('wraps the selection in bold or italic, unwraps it again, and inserts a placeholder when nothing is selected', () => {
    expect(wrap('Meet at 6', 8, 9, '**', 'bold')).toEqual({ text: 'Meet at **6**', start: 10, end: 11 });
    expect(wrap('Meet at **6**', 10, 11, '**', 'bold')).toEqual({ text: 'Meet at 6', start: 8, end: 9 });
    expect(wrap('Go ', 3, 3, '*', 'italic text')).toEqual({ text: 'Go *italic text*', start: 4, end: 15 });
  });

  it('adds italic inside bold instead of eating the bold, and wraps each line on its own', () => {
    expect(wrap('Meet at **6**', 10, 11, '*', 'italic').text).toBe('Meet at ***6***');
    expect(wrap('Harness\nGloves ', 0, 15, '**', 'bold').text).toBe('**Harness**\n**Gloves** ');
  });

  it('turns the selected lines into a list and back, skipping blank lines and the line after a full-line selection', () => {
    const on = toggleList('Bring:\nHarness\nGloves', 9, 18);
    expect(on.text).toBe('Bring:\n- Harness\n- Gloves');
    expect(toggleList(on.text, on.start, on.end).text).toBe('Bring:\nHarness\nGloves');
    expect(toggleList('A\nB\nC', 0, 2).text).toBe('- A\nB\nC');
    expect(toggleList('Harness\n\nGloves', 0, 15).text).toBe('- Harness\n\n- Gloves');
    expect(toggleList('• Harness\n• Gloves', 0, 18).text).toBe('Harness\nGloves');
  });

  it('makes a link with the address selected', () => {
    const r = link('See map', 4, 7);
    expect(r.text).toBe('See [map](https://)');
    expect(r.text.slice(r.start, r.end)).toBe('https://');
  });
});
