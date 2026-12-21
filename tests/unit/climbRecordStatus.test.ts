import { recordStatus, toClimbDetail } from '../../src/frontend/data/climbDetail';

// The admin closeout panel opens only for 'completed': it must come from the record, not the public Open/Closed label.
describe('recordStatus', () => {
  const now = new Date('2026-12-21T00:00:00Z');
  const at = (status: string, extra = {}) => recordStatus(toClimbDetail({ id: 'c1', title: 'Mt. Apo', status, ...extra }, now));

  it('maps each stored status, so a completed climb opens its closeout', () => {
    expect(at('completed')).toBe('completed');
    expect(at('open')).toBe('open');
    expect(at('closed')).toBe('closed');
    expect(at('cancelled')).toBe('cancelled');
    expect(at('open', { cancellationStatus: 'cancelled' })).toBe('cancelled');
    expect(recordStatus(undefined)).toBe('');
  });
});
