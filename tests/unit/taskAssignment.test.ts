import { describe, expect, it } from 'vitest';
import { assignmentNotice } from '../../src/backend/functions/src/shared/taskAssignment.js';
import { siteLink } from '../../src/frontend/data/notifications';

const task = { title: 'Print waivers', ownerUid: 'ana', ownerName: 'Ana Cruz', updatedByName: 'Owee', dueDate: '2026-12-10' };

describe('task assignment notice', () => {
  it('tells the new owner, with who assigned it and the due date, and links to the task', () => {
    expect(assignmentNotice(null, task, 't1')).toEqual({
      id: 'task_t1_ana', userId: 'ana', type: 'task_assigned', title: 'New task: Print waivers',
      message: 'Owee assigned this to you. Due 2026-12-10.', link: '/admin/tasks?task=t1',
    });
  });
  it('stays quiet when the owner is unchanged or removed', () => {
    expect(assignmentNotice(task, { ...task, status: 'done' }, 't1')).toBeNull();
    expect(assignmentNotice(task, { ...task, ownerUid: '', ownerName: '' }, 't1')).toBeNull();
  });
  it('also tells people who assign a task to themselves', () => {
    expect(assignmentNotice(null, { ...task, updatedBy: 'ana' }, 't1')?.message).toBe('You assigned this to yourself. Due 2026-12-10.');
    expect(assignmentNotice(null, { ...task, updatedByName: 'Ana Cruz' }, 't1')?.message).toMatch(/^You assigned/);
  });
  it('tells the next person when a task is handed over', () => {
    expect(assignmentNotice(task, { ...task, ownerUid: 'ben', ownerName: 'Ben Reyes' }, 't1')?.userId).toBe('ben');
  });
  it('opens the task from the bell, and the tracker for older notices', () => {
    expect(siteLink('/admin/tasks?task=t1')).toBe('/admin/tasks?task=t1');
    expect(siteLink('/admin/tasks')).toBe('/admin/tasks');
    expect(siteLink('/admin/tasks?task=a b')).toBe('/admin/registrations');
    expect(siteLink('/account/tasks?task=t1')).toBe('/admin/tasks?task=t1');
  });
  it('uses the editor uid when the task has one, so two people with one name are not taken for the owner', () => {
    const named = { ...task, ownerName: 'Mark Reyes', updatedByName: 'Mark Reyes' };
    expect(assignmentNotice(null, { ...named, updatedBy: 'other' }, 't1')?.message).toMatch(/^Mark Reyes assigned/);
  });
});
