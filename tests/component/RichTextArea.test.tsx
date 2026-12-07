import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import RichTextArea from '../../src/frontend/components/admin/RichTextArea';

function Harness() {
  const [v, setV] = useState('Harness');
  return <><label htmlFor="d">Details</label><RichTextArea id="d" value={v} max={2000} onChange={setV} /></>;
}

describe('RichTextArea', () => {
  it('bolds the selection from the toolbar and with Ctrl+I', () => {
    render(<Harness />);
    const box = screen.getByLabelText('Details') as HTMLTextAreaElement;
    box.setSelectionRange(0, 7);
    fireEvent.click(screen.getByRole('button', { name: 'Bold (Ctrl+B)' }));
    expect(box).toHaveValue('**Harness**');
    box.setSelectionRange(11, 11);
    fireEvent.keyDown(box, { key: 'i', ctrlKey: true });
    expect(box).toHaveValue('**Harness***italic text*');
    fireEvent.click(screen.getByRole('button', { name: 'Bulleted list' }));
    expect(box.value.startsWith('- ')).toBe(true);
  });
});
