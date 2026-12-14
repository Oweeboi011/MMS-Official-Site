import { fireEvent, render, screen } from '@testing-library/react';
import EditorSections from '../../src/frontend/components/admin/EditorSections';
import type { CollectionSpec, Field } from '../../src/frontend/data/siteSchemas';

const spec = {
  id: 'x', label: 'X', collection: 'x', sectionNotes: { Basics: 'Start here.', Fees: 'Money.' },
  fields: [
    { key: 'poster', label: 'Poster', kind: 'link' },
    { key: 'title', label: 'Name', kind: 'text', required: true, section: 'Basics' },
    { key: 'fee', label: 'Fee', kind: 'text', section: 'Fees' },
  ],
} as unknown as CollectionSpec;
const field = (f: Field) => <p key={f.key}>field:{f.label}</p>;

describe('EditorSections (steps)', () => {
  it('shows one section at a time with what is still needed, and moves with Next / Back', () => {
    render(<EditorSections spec={spec} values={{ poster: '', title: '', fee: '' }} renderField={field} />);
    expect(screen.getByRole('heading', { name: 'Basics' })).toBeInTheDocument();
    expect(screen.getByText('field:Poster')).toBeInTheDocument(); // fields before the first section join step 1
    expect(screen.getByText('Still needed: Name')).toBeInTheDocument();
    expect(screen.queryByText('field:Fee')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Next: Fees →' }));
    expect(screen.getByText('field:Fee')).toBeInTheDocument();
    expect(screen.getByText('Step 2 of 2')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '← Basics' }));
    expect(screen.getByRole('heading', { name: 'Basics' })).toBeInTheDocument();
  });

  it('jumps from the side menu and marks the current step', () => {
    render(<EditorSections spec={spec} values={{ poster: '', title: 'Pulag', fee: '' }} renderField={field} />);
    fireEvent.click(screen.getByRole('button', { name: /^Fees/ }));
    expect(screen.getByRole('heading', { name: 'Fees' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Fees/ })).toHaveAttribute('aria-current', 'step');
    expect(screen.getByText('1 of 2 sections filled')).toBeInTheDocument();
  });
});
