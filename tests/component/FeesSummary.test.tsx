import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import FeesSummary from '../../src/frontend/components/admin/FeesSummary';
import { rowsToForm } from '../../src/frontend/data/records';

describe('FeesSummary', () => {
  it('totals what trainees and members joining pay', () => {
    const fees = rowsToForm([
      { label: 'Training fee', amount: '1500', optional: false, traineesOnly: true },
      { label: 'Environmental fee', amount: '200', optional: false, traineesOnly: false },
      { label: 'Tent rental', amount: '300', optional: true, traineesOnly: false },
    ]);
    render(<FeesSummary fees={fees} />);
    const summary = screen.getByLabelText('Fees summary');
    expect(summary).toHaveTextContent('Trainees pay₱1,700');
    expect(summary).toHaveTextContent('Members joining pay₱200');
    expect(summary).toHaveTextContent('Optional, if availed1 item');
  });

  it('leaves fees sponsored for trainees out of what trainees pay', () => {
    render(<FeesSummary fees={rowsToForm([{ label: 'Venue', amount: '500', sponsorTrainees: true }, { label: 'Shirt', amount: '350' }])} />);
    expect(screen.getByLabelText('Fees summary')).toHaveTextContent('Trainees pay₱350Members joining pay₱850');
  });

  it('shows nothing until a fee is entered', () => {
    const { container } = render(<FeesSummary fees="" />);
    expect(container).toBeEmptyDOMElement();
  });
});
