import { act, render } from '@testing-library/react';
import { MemoryRouter, useNavigate, type NavigateFunction } from 'react-router-dom';
import PageViews from '../../src/frontend/components/PageViews';

const logPageView = vi.hoisted(() => vi.fn());
vi.mock('../../src/frontend/services/analytics', () => ({ logPageView }));

it('counts a visit once when its address moves to the readable one', () => {
  vi.useFakeTimers();
  let go!: NavigateFunction;
  const Nav = () => { go = useNavigate(); return null; };
  render(<MemoryRouter initialEntries={['/climbs/AbC1']}><PageViews /><Nav /></MemoryRouter>);
  act(() => { void go('/climbs/mt-pulag-2026', { replace: true }); });
  act(() => { vi.advanceTimersByTime(1500); });
  expect(logPageView.mock.calls).toEqual([['/climbs/mt-pulag-2026']]);
  vi.useRealTimers();
});
