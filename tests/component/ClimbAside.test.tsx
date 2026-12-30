import { act, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import ClimbAside from '../../src/frontend/components/ClimbAside';
import { toClimbDetail } from '../../src/frontend/data/climbDetail';
import { setSignedInHint } from '../../src/frontend/lib/signedInHint';

const climb = toClimbDetail({ title: 'Mt. Pulag', status: 'open', type: 'major' }, new Date('2026-11-01T00:00:00Z'))!;
const renderAside = () => render(<MemoryRouter><ClimbAside climb={climb} id="c 1" registered={null} /></MemoryRouter>);

describe('ClimbAside admin links', () => {
  afterEach(() => setSignedInHint(false));

  it('shows Registrants and Edit climb to admins only', () => {
    setSignedInHint(true, 'member');
    renderAside();
    expect(screen.queryByRole('button', { name: 'Edit climb' })).toBeNull();
    act(() => setSignedInHint(true, 'admin'));
    expect(screen.getByRole('link', { name: 'Registrants' })).toHaveAttribute('href', '/admin/climbs/c 1');
    expect(screen.getByRole('button', { name: 'Edit climb' })).toHaveAttribute('aria-haspopup', 'dialog');
  });
});

describe('ClimbAside join button', () => {
  afterEach(() => setSignedInHint(false));

  it('signed in: Register; signed out: How to join + free account', () => {
    renderAside();
    expect(screen.getByRole('link', { name: /How to join this climb/ })).toHaveAttribute('href', '/membership/join#climb-first');
    expect(screen.getByRole('link', { name: 'Create a free account' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /^Register/ })).toBeNull();
    act(() => setSignedInHint(true, 'member'));
    expect(screen.getByRole('link', { name: /^Register/ })).toHaveAttribute('href', '/climbs/c 1/register');
    expect(screen.queryByRole('link', { name: /How to join/ })).toBeNull();
  });
});

describe('ClimbAside on an open training', () => {
  afterEach(() => setSignedInHint(false));

  it('offers Register, or Sign in to register, and nothing once closed', () => {
    const training = (status: string) => toClimbDetail({ title: 'BMCM 2027', status, type: 'training' }, new Date('2026-12-30T00:00:00Z'))!;
    const { rerender } = render(<MemoryRouter><ClimbAside climb={training('open')} id="b27" registered={null} /></MemoryRouter>);
    expect(screen.getByRole('link', { name: /Sign in to register/ })).toHaveAttribute('href', '/climbs/b27/register');
    act(() => setSignedInHint(true, 'member'));
    expect(screen.getByRole('link', { name: /^Register/ })).toHaveAttribute('href', '/climbs/b27/register');
    rerender(<MemoryRouter><ClimbAside climb={training('closed')} id="b27" registered={null} /></MemoryRouter>);
    expect(screen.queryByRole('link', { name: /^Register/ })).toBeNull();
  });
});

describe('ClimbAside poster', () => {
  it('links the full poster instead of a side thumbnail (the poster is the page banner)', () => {
    const withPoster = toClimbDetail({ title: 'Mt. Pulag', status: 'open', type: 'major', poster: 'https://x.test/p.jpg' }, new Date('2026-11-01T00:00:00Z'))!;
    render(<MemoryRouter><ClimbAside climb={withPoster} id="c1" registered={null} /></MemoryRouter>);
    expect(screen.getByRole('link', { name: /View full poster/ })).toHaveAttribute('href', 'https://x.test/p.jpg');
    expect(screen.queryByRole('img', { name: /Poster:/ })).toBeNull();
  });

  it('warns against paying on the cancelled Training record itself', () => {
    const cancelled = toClimbDetail({ status: 'cancelled', type: 'training' }, new Date())!;
    render(<MemoryRouter><ClimbAside climb={cancelled} id="c1" registered={null} /></MemoryRouter>);
    expect(screen.getByRole('region', { name: 'Fees' })).toHaveTextContent(/cancelled.*do not pay/i);
  });

  it.each([['training', false], ['major', true]])('shows the %s fee schedule publicly only for an Open Climb', (type, publicFees) => {
    const priced = toClimbDetail({ title: 'Sample', status: 'open', type, fees: [{ label: 'Field fee', amount: '500' }] }, new Date())!;
    render(<MemoryRouter><ClimbAside climb={priced} id="c1" registered={null} /></MemoryRouter>);
    const fees = screen.getByRole('region', { name: 'Fees' });
    if (publicFees) expect(fees).toHaveTextContent('Field fee');
    else {
      expect(fees).not.toHaveTextContent('Field fee');
      expect(fees).toHaveTextContent('available to eligible trainees and authorized officers');
    }
  });
});
