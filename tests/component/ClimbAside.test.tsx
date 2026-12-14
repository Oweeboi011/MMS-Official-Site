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

describe('ClimbAside poster', () => {
  it('links the full poster instead of a side thumbnail (the poster is the page banner)', () => {
    const withPoster = toClimbDetail({ title: 'Mt. Pulag', status: 'open', type: 'major', poster: 'https://x.test/p.jpg' }, new Date('2026-11-01T00:00:00Z'))!;
    render(<MemoryRouter><ClimbAside climb={withPoster} id="c1" registered={null} /></MemoryRouter>);
    expect(screen.getByRole('link', { name: /View full poster/ })).toHaveAttribute('href', 'https://x.test/p.jpg');
    expect(screen.queryByRole('img', { name: /Poster:/ })).toBeNull();
  });
});
