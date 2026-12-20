import { closeoutWarning, closeoutsCsv, historicalMissingCloseouts, toCloseoutReport } from '../../src/frontend/data/climbCloseout';

it('shows missing, draft, overdue and corrections warnings only after completion', () => {
  const now = 2_000_000;
  const missing = toCloseoutReport('c1', { status: 'missing', dueAt: { toMillis: () => now - 1 } });
  const draft = toCloseoutReport('c1', { status: 'draft' });
  const correction = toCloseoutReport('c1', { status: 'changes_requested', review: { status: 'changes_requested' } });

  expect(closeoutWarning('open', missing, now)).toBeNull();
  expect(closeoutWarning('completed', null, now)).toMatch(/required/);
  expect(closeoutWarning('completed', draft, now)).toMatch(/Draft/);
  expect(closeoutWarning('completed', missing, now)).toMatch(/Overdue/);
  expect(closeoutWarning('completed', correction, now)).toMatch(/corrections/);
  expect(closeoutWarning('cancelled', missing, now)).toBeNull();
});

it('maps the filed attendance, actuals, finance reconciliation and original plan snapshot', () => {
  const report = toCloseoutReport('c1', {
    postClimb: {
      attendance: ['registration-1', 'registration-1:guest:0'],
      attendanceConfirmed: true,
      actualDates: '2026-01-04',
      actualLocation: 'Actual trail',
      actualItinerary: 'Summit reached at noon.',
      feedback: 'Improve water planning.',
    },
    planSnapshot: { dates: '2026-01-03', location: 'Planned trail', itinerary: [{ day: 'Day 1', entries: [{ time: '07:00', activity: 'Start' }] }] },
    financial: { outstandingBalances: 15, unverifiedPayments: 20, unpricedRegistrations: 1 },
  });

  expect(report).toMatchObject({
    attendance: ['registration-1', 'registration-1:guest:0'],
    attendanceConfirmed: true,
    actualDates: '2026-01-04',
    actualLocation: 'Actual trail',
    actualItinerary: 'Summit reached at noon.',
    feedback: 'Improve water planning.',
    planSnapshot: { dates: '2026-01-03', location: 'Planned trail' },
    financial: { outstandingBalances: 15, unverifiedPayments: 20, unpricedRegistrations: 1 },
  });
});

it('exports closeout facts without roster identifiers or receipt/contact fields', () => {
  const report = toCloseoutReport('c1', {
    title: '=Mt. Test',
    status: 'submitted',
    submittedAt: { toMillis: () => 1_700_000_000_000 },
    postClimb: { attendance: ['private-registration-id'], attendanceConfirmed: true, narrative: 'Completed safely.' },
    financial: { verifiedCollections: 100, refunds: 5, actualExpenses: 25, mmsIncome: 15, outstandingBalances: 10, unverifiedPayments: 0, unpricedRegistrations: 0 },
  });
  const csv = closeoutsCsv([report]);

  expect(csv).toContain('"Rostered attendees"');
  expect(csv).toContain('"\'=Mt. Test"');
  expect(csv).toContain('"1"');
  expect(csv).toContain('"MMS income retained by MMS"');
  expect(csv).not.toContain('private-registration-id');
  expect(csv).not.toMatch(/email|mobile|receipt/i);
});

it('lists historical completed Open Climbs without creating reports or alerting participants', () => {
  const rows = historicalMissingCloseouts([
    { id: 'old', data: { status: 'completed', type: 'minor', title: 'Old climb' } },
    { id: 'existing', data: { status: 'completed', type: 'minor' } },
    { id: 'training', data: { status: 'completed', type: 'training' } },
    { id: 'cancelled', data: { status: 'completed', type: 'minor', cancellationStatus: 'cancelled' } },
    { id: 'postponed', data: { status: 'completed', type: 'minor', cancellationStatus: 'postponed' } },
  ], new Set(['existing']));

  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({ climbId: 'old', title: 'Old climb', status: 'missing', historical: true });
  expect(rows[0].dueAt).toBe(0);
});
