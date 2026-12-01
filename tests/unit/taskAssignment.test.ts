import { describe, expect, it } from 'vitest';
import { assignmentNotice } from '../../src/backend/functions/src/shared/taskAssignment.js';
import { siteLink } from '../../src/frontend/data/notifications';

const task = { title: 'Print waivers', ownerUid: 'ana', ownerName: 'Ana Cruz', updatedByName: 'Owee', dueDate: '2026-12-10' };

describe('task assignment notice', () => {
  it('tells the new owner, with who assigned it and the due date', () => {
    expect(assignmentNotice(null, task, 't1')).toEqual({
      id: 'task_t1_ana', userId: 'ana', type: 'task_assigned', title: 'New task: Print waivers',
      message: 'Owee assigned this to you. Due 2026-12-10.', link: '/account/tasks',
    });
  });
  it('stays quiet when the owner is unchanged, removed, or assigned themselves', () => {
    expect(assignmentNotice(task, { ...task, status: 'done' }, 't1')).toBeNull();
    expect(assignmentNotice(task, { ...task, ownerUid: '', ownerName: '' }, 't1')).toBeNull();
    expect(assignmentNotice(null, { ...task, updatedByName: 'Ana Cruz' }, 't1')).toBeNull();
  });
  it('tells the next person when a task is handed over', () => {
    expect(assignmentNotice(task, { ...task, ownerUid: 'ben', ownerName: 'Ben Reyes' }, 't1')?.userId).toBe('ben');
  });
  it('opens My tasks from the bell', () => {
    expect(siteLink('/account/tasks')).toBe('/account/tasks');
  });
  it('uses the editor uid when the task has one, so two people with one name still get told', () => {
    const named = { ...task, ownerName: 'Mark Reyes', updatedByName: 'Mark Reyes' };
    expect(assignmentNotice(null, { ...named, updatedBy: 'other' }, 't1')?.userId).toBe('ana');
    expect(assignmentNotice(null, { ...named, updatedBy: 'ana' }, 't1')).toBeNull();
  });
});
