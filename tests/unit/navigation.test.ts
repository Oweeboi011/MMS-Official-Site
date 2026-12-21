import { climbTrail, isToolPath, pageTrail, trailFor } from '../../src/frontend/data/breadcrumbs';
import { committeeRoles, kindSummary, roleBadge, roleSummary } from '../../src/frontend/data/memberDirectory';
import { visibleTabs, workspaceAt, workspaceTrail } from '../../src/frontend/data/workspace';

const labels = (t: { label: string }[] | null) => t?.map((c) => c.label);

describe('breadcrumb trails', () => {
  it('puts section pages under their section and account pages under My account', () => {
    expect(labels(trailFor('/activities/calendar'))).toEqual(['Activities']);
    expect(trailFor('/activities')).toEqual([]);
    expect(labels(trailFor('/account/orders'))).toEqual(['My account']);
    expect(trailFor('/account/details')).toEqual([]);
    expect(labels(trailFor('/account/climbs/r1/waiver'))).toEqual(['My account', 'My climbs']);
    expect(trailFor('/account/sign-in')).toBeNull();
    expect(trailFor('/privacy')).toBeNull();
  });
  it('places climbs by type and builds trails from menu labels', () => {
    expect(climbTrail(false).map((c) => c.to)).toEqual(['/activities', '/activities/open-climbs']);
    expect(climbTrail(true).map((c) => c.to)).toEqual(['/training', '/training/bmcm']);
    expect(pageTrail('activities', 'nope')).toEqual([{ to: '/activities', label: 'Activities' }]);
  });
  it('knows tool pages', () => {
    expect(['/admin', '/admin/users', '/content', '/finance', '/gear'].every(isToolPath)).toBe(true);
    expect(['/administer', '/contents', '/account/details'].some(isToolPath)).toBe(false);
  });
});

describe('workspace tabs', () => {
  it('shows officers only their tools and admins everything', () => {
    expect(visibleTabs({ admin: false, officer: true }).map((t) => [t.id, t.pages.map((p) => p.to)])).toEqual([
      ['tasks', ['/admin/tasks']], ['content', ['/content']], ['finance', ['/finance', '/gear']], ['system', ['/admin/workflow']],
    ]);
    expect(visibleTabs({ admin: true, officer: false }).map((t) => t.id)).toEqual(['climbs', 'tasks', 'content', 'finance', 'people', 'system']);
    expect(visibleTabs({ admin: false, officer: false })).toEqual([]);
  });
  it('finds the tab for detail pages and builds their crumbs', () => {
    expect(workspaceAt('/admin/climbs/c1')?.tab.id).toBe('climbs');
    expect(workspaceAt('/admin/members/u1')?.page.to).toBe('/admin/members');
    expect(workspaceAt('/admin/closeouts/c1/print')?.page.label).toBe('Post-climb reports');
    expect(workspaceAt('/admin/unknown')).toBeNull();
    expect(labels(workspaceTrail('/admin/climbs/c1'))).toEqual(['Admin']);
    expect(labels(workspaceTrail('/admin/members/u1'))).toEqual(['Members']);
    expect(labels(workspaceTrail('/admin/users'))).toEqual(['People']);
    expect(labels(workspaceTrail('/gear'))).toEqual(['Finance']);
    expect(workspaceTrail('/admin')).toEqual([]);
  });
});

describe('member profile helpers', () => {
  it('sums climb roles, most often first', () => {
    expect(roleSummary([{ role: 'Sweep' }, { role: 'Lead' }, { role: 'Lead' }, { role: '' }])).toBe('Lead ×2 · Sweep ×1');
    expect(kindSummary([{ kind: 'Minor' }, { kind: 'Major' }, { kind: 'Major' }, { kind: '' }])).toBe('Major ×2 · Minor ×1');
  });
  const role = (org: string, title: string, term: string, current: boolean) => ({ org, title, term, current });
  it('lists posts current first, newest term first, and adds committees no post names', () => {
    expect(committeeRoles({ committee: 'ExeCom, TCom', roles: [role('BOT', 'Trustee', '2019–2021', false), role('ExeCom', 'President', '2025–2027', true)] })).toEqual([
      role('ExeCom', 'President', '2025–2027', true), role('TCom', 'Member', '', true), role('BOT', 'Trustee', '2019–2021', false),
    ]);
    expect(committeeRoles({ committee: '—', roles: [] })).toEqual([]);
  });
  it('badges the current President first, then BOT, ExeCom, TCom', () => {
    expect(roleBadge({ committee: 'ExeCom', roles: [role('ExeCom', 'President', '2025–2027', true)] })).toBe('president');
    expect(roleBadge({ committee: 'ExeCom', roles: [role('ExeCom', 'President', '2021–2023', false), role('ExeCom', 'Vice President', '', true)] })).toBe('execom');
    expect(roleBadge({ committee: 'TCom, BOT', roles: [] })).toBe('bot');
    expect(roleBadge({ committee: 'TCom', roles: [] })).toBe('tcom');
    expect(roleBadge({ committee: '—', roles: [] })).toBeNull();
  });
});
