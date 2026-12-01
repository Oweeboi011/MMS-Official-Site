import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import { MemoryRouter, Link, Route, Routes } from 'react-router-dom';
import RouteFocus from '../../src/frontend/components/RouteFocus';

const app = (
  <MemoryRouter initialEntries={['/']}>
    <RouteFocus />
    <Link to="/two">go</Link>
    <Link to="/two#part">hash</Link>
    <Routes>
      <Route path="/" element={<h1>One</h1>} />
      <Route path="/two" element={<h1>Two</h1>} />
    </Routes>
  </MemoryRouter>
);

describe('RouteFocus', () => {
  it('leaves focus alone on first load', () => {
    render(app);
    expect(screen.getByRole('heading', { name: 'One' })).not.toHaveFocus();
  });
  it('focuses the new h1 after navigating', async () => {
    render(app);
    fireEvent.click(screen.getByRole('link', { name: 'go' }));
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Two' })).toHaveFocus());
  });
  it('does not move focus for #hash links', async () => {
    render(app);
    fireEvent.click(screen.getByRole('link', { name: 'hash' }));
    await new Promise((r) => setTimeout(r, 50));
    expect(screen.getByRole('heading', { name: 'Two' })).not.toHaveFocus();
  });
});
