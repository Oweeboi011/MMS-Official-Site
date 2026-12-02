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
