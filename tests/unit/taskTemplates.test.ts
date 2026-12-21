import { formToRows, tasksFromTemplate, templateToForm, toTemplate } from '../../src/frontend/data/taskTemplates';
import { linkedView, viewLink } from '../../src/frontend/data/taskLink';

describe('task templates', () => {
  const t = toTemplate('tp1', { name: 'Prep', rows: [{ title: 'Book van', committee: 'tcom', daysBefore: 7, notes: 'Two vans' }, { title: 'Thank hosts', committee: 'ExeCom', daysBefore: '', notes: '' }, { title: '' }] });
  it('reads stored rows, dropping blank ones; blank days means no due date', () => {
    expect(t.rows).toEqual([{ title: 'Book van', committee: 'tcom', daysBefore: 7, notes: 'Two vans' }, { title: 'Thank hosts', committee: 'execom', daysBefore: -1, notes: '' }]);
  });
  it('round-trips through the editor rows', () => {
    expect(formToRows(templateToForm(t))).toEqual(t.rows);
  });
  it('makes tasks due N days before the climb, linked to it', () => {
    const tasks = tasksFromTemplate(t, '2027-01-16', '/climbs/c1');
    expect(tasks.map((x) => [x.title, x.committee, x.dueDate, x.link])).toEqual([['Book van', 'tcom', '2027-01-09', '/climbs/c1'], ['Thank hosts', 'execom', '', '/climbs/c1']]);
    expect(tasksFromTemplate(t, '', '')[0].dueDate).toBe('');
  });
});

describe('task view links', () => {
  it('shares filters; "me" means whoever opens it', () => {
    const link = viewLink('https://x.org', { committee: 'tcom', status: '', ownerUid: 'u1', sort: 'priority' }, ' venue ', 'u1');
    expect(link).toBe('https://x.org/admin/tasks?committee=tcom&owner=me&sort=priority&q=venue');
    expect(linkedView(new URL(link).searchParams, 'u9')).toEqual({ view: { committee: 'tcom', status: '', ownerUid: 'u9', sort: 'priority' }, q: 'venue' });
    expect(linkedView(new URLSearchParams('task=t1'), 'u9')).toBeNull();
    expect(viewLink('https://x.org', { committee: '', status: '', ownerUid: '', sort: 'due' }, '', 'u1')).toBe('https://x.org/admin/tasks');
  });
});
