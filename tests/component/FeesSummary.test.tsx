import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import FeesSummary from '../../src/frontend/components/admin/FeesSummary';
import { rowsToForm } from '../../src/frontend/data/records';

describe('FeesSummary', () => {
  it('totals what trainees and members joining pay, and the expected expenses', () => {
    const fees = rowsToForm([
      { label: 'Training fee', amount: '1500', optional: false, traineesOnly: true },
      { label: 'Environmental fee', amount: '200', optional: false, traineesOnly: false },
      { label: 'Tent rental', amount: '300', optional: true, traineesOnly: false },
    ]);
    const expenses = rowsToForm([{ item: 'Bus fare', amount: '450' }, { item: 'Food', amount: '' }]);
    render(<FeesSummary fees={fees} expenses={expenses} />);
    const summary = screen.getByLabelText('Fees and expenses summary');
    expect(summary).toHaveTextContent('Trainees pay₱1,700');
    expect(summary).toHaveTextContent('Members joining pay₱200');
    expect(summary).toHaveTextContent('Optional, if availed1 item');
    expect(summary).toHaveTextContent('Expected expenses (estimate)₱450');
  });

  it('shows nothing until a fee or expense is entered', () => {
    const { container } = render(<FeesSummary fees="" expenses="" />);
    expect(container).toBeEmptyDOMElement();
  });
});
