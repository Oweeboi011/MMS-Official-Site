import { describe, expect, it } from 'vitest';
import { format } from '../../tools/admin/trainingText.mjs';

const nl = String.fromCharCode(10);
const t = (...l: string[]) => l.join(nl);

describe('format (training text for the rich text toolbar)', () => {
  it('leaves plain one-per-line lists alone (they show as a checklist)', () => {
    for (const plain of [t('Valid ID', 'Pen and notebook', 'Filled-out application form'), t('Harness', '', 'Gloves'), 'Headlamp – for the night trek']) expect(format(plain)).toBe(plain);
  });

  it('bolds item names and headings, joins split items and keeps one list', () => {
    expect(format(t('All trainees are expected to:', '', 'Participate Actively – Attend.', '', 'Follow Instructions — Listen.')))
      .toBe(t('All trainees are expected to:', '', '- **Participate Actively** – Attend.', '- **Follow Instructions** – Listen.'));
    expect(format(t('## Course Activities', '- Wound Care ', '– Dressings.', '- Splints – Immobilize.', 'Training Materials', '- Pen')))
      .toBe(t('**Course Activities**', '- **Wound Care** – Dressings.', '- **Splints** – Immobilize.', '', '**Training Materials**', '- Pen'));
  });

  it('keeps a dash line after a blank line where it is, and is stable on its own output', () => {
    const text = t('- Pen', '', '– note');
    expect(format(text)).toBe(text);
    const once = format(t('Gear', '- Rope – 30 m', '- Helmet'));
    expect(format(once)).toBe(once);
  });
});
