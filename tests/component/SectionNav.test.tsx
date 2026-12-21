import { fireEvent, render, screen, within } from '@testing-library/react';
import SectionNav from '../../src/frontend/components/SectionNav';

describe('SectionNav', () => {
  it('lists top-level panels as jump links and opens a folded panel on jump', async () => {
    render(
      <SectionNav label="On this page">
        <details className="register-section"><summary><strong>Payments and fees</strong> (3)</summary><details className="register-section"><summary><strong>Inner</strong></summary></details></details>
        <details className="register-section"><summary><strong>Transport</strong></summary></details>
        <section><h2>Post-climb report</h2></section>
      </SectionNav>,
    );
    const nav = await screen.findByRole('navigation', { name: 'On this page' });
    const links = within(nav).getAllByRole('link');
    expect(links.map((l) => l.textContent)).toEqual(['Payments and fees', 'Transport', 'Post-climb report']);
    expect(links[1]).toHaveAttribute('href', '#sec-transport');
    const transport = document.getElementById('sec-transport') as HTMLDetailsElement;
    expect(transport.open).toBe(false);
    fireEvent.click(links[1]);
    expect(transport.open).toBe(true);
  });

  it('stays out of the way on short pages', () => {
    render(<SectionNav label="On this page"><details className="register-section"><summary><strong>One</strong></summary></details></SectionNav>);
    expect(screen.queryByRole('navigation')).toBeNull();
  });
});
