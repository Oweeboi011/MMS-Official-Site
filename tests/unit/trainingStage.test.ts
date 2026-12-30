import { NO_MEMBERSHIP, type Membership } from '../../src/frontend/data/membership';
import { stageByRule, stageChange } from '../../src/frontend/data/trainingStage';
import type { TraineeRow } from '../../src/frontend/data/traineeTracker';

const row = (over: Partial<TraineeRow> = {}) => ({ ready: false, inducted: false, oathTaken: false, ...over }) as TraineeRow;
const member = (over: Partial<Membership>): Membership => ({ accountType: 'member', stage: 'trainee', memberSince: 2026, memberNo: '', ...over });
const now = new Date('2026-12-30T04:00:00Z');

it('is trainee, then probationary once graduated, then full once inducted and the oath is taken', () => {
  expect(stageByRule(row())).toBe('trainee');
  expect(stageByRule(row({ inducted: true, oathTaken: true }))).toBe('trainee');
  expect(stageByRule(row({ ready: true, oathTaken: true }))).toBe('probationary');
  expect(stageByRule(row({ ready: true, inducted: true, oathTaken: true }))).toBe('full');
});

it('suggests a change only where the account differs', () => {
  expect(stageChange(row(), '2026', member({}), now)).toBeNull();
  expect(stageChange(row({ ready: true }), '2026', member({}), now)).toMatchObject({ stage: 'probationary', memberSince: 2026 });
  expect(stageChange(row(), '2026', member({ accountType: '' }), now)).toMatchObject({ accountType: 'member', stage: 'trainee' });
});

it('makes a new account a trainee, adding the batch only once that year has started', () => {
  expect(stageChange(row(), '2027', { ...NO_MEMBERSHIP, accountType: 'guest' }, now)).toEqual({ accountType: 'member', stage: 'trainee', memberSince: null, memberNo: '' });
  expect(stageChange(row(), '2027', member({ memberSince: null }), now)).toBeNull();
  expect(stageChange(row(), '2027', member({ memberSince: null }), new Date('2026-12-31T16:30:00Z'))).toBeNull(); // Manila's new year, not yet the rules'
  expect(stageChange(row(), '2027', member({ memberSince: null }), new Date('2027-01-01T00:30:00Z'))).toMatchObject({ memberSince: 2027 });
});

it('never lowers anyone, and leaves full members and other or unknown batches alone', () => {
  expect(stageChange(row(), '2026', member({ stage: 'probationary' }), now)).toBeNull();
  expect(stageChange(row({ ready: true }), '2026', member({ stage: 'probationary', memberSince: null }), now)).toBeNull();
  expect(stageChange(row(), '2026', member({ stage: 'full' }), now)).toBeNull();
  expect(stageChange(row(), '2027', member({ stage: 'probationary', memberSince: 2026 }), now)).toBeNull();
});
