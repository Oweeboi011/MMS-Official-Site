import { myDataFile } from '../../src/frontend/data/myData';

it('writes stored times as readable dates, at any depth, and says what is left out', () => {
  const at = { toDate: () => new Date('2026-11-20T01:00:00Z') };
  const file = JSON.parse(myDataFile({ account: null, registrations: [{ id: 'r1', createdAt: at, adminNotes: 'private remark', payments: [{ amount: 500, submittedAt: at, reviewedBy: 'Officer' }] }] }, new Date('2027-01-01T00:00:00Z')));
  expect(file).toMatchObject({ downloadedAt: '2027-01-01T00:00:00.000Z', account: null,
    registrations: [{ id: 'r1', createdAt: '2026-11-20T01:00:00.000Z', payments: [{ amount: 500, submittedAt: '2026-11-20T01:00:00.000Z' }] }] });
  expect(JSON.stringify(file)).not.toMatch(/private remark|reviewedBy/);
  expect(file.about).toMatch(/Not included:.*officers’ notes/);
});
