import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import ContentBlocks from '../../src/frontend/components/ContentBlocks';

describe('ContentBlocks collapsible rich text', () => {
  it('folds a block under its title and renders its rich text inside', async () => {
    const { container } = render(<MemoryRouter><ContentBlocks blocks={[{ type: 'rich', eyebrow: 'Training (BMCM)', title: 'What trainees will do.', text: '**Knots**\n\n- Harness', collapse: true }]} /></MemoryRouter>);
    const details = container.querySelector('details.block-collapse');
    expect(details).not.toBeNull();
    expect(details).not.toHaveAttribute('open');
    expect(screen.getByRole('heading', { name: 'What trainees will do.' }).closest('summary')).not.toBeNull();
    expect((await screen.findByText('Knots')).tagName).toBe('STRONG');
  });
});
