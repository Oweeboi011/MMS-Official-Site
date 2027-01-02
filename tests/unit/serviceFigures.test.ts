import { bytesText, plainName, serviceFigures } from '../../src/frontend/data/serviceFigures';

describe('service figures', () => {
  it('labels each answer in plain words', () => {
    expect(serviceFigures('getFunctionHealth', { configured: true, executionCount: 1200, failedCount: null }).rows).toEqual([['Runs', '1,200'], ['Failed runs', '—']]);
    expect(serviceFigures('getStorageUsage', { totalBytes: 3 * 1024 ** 2, totalFiles: 4, folders: [{ folder: 'gcash-qr', fileCount: 4, bytes: 3 * 1024 ** 2 }, { folder: 'trail-images', fileCount: 0, bytes: 0 }] }).rows)
      .toEqual([['Total', '3.0 MB in 4 files'], ['Gcash qr', '3.0 MB']]);
    expect(serviceFigures('getBillingCost', { month: 'January 2027', totalCost: 0.5, byService: [{ service: 'Firestore', cost: 0.5 }] }).rows).toEqual([['Total, January 2027', 'US$0.50'], ['Firestore', 'US$0.50']]);
    expect(serviceFigures('getEmailStats', { requests: 9, hardBounces: 1, softBounces: 2 }).rows).toContainEqual(['Bounced', '3']);
  });

  it('says why a service has no figures', () => {
    expect(serviceFigures('getBillingCost', { configured: false, reason: 'No export table.' })).toEqual({ rows: [], note: 'No export table.' });
  });

  it('names stored types and sizes for people', () => {
    expect(plainName('climb_closeout_overdue')).toBe('Post-climb report overdue');
    expect(bytesText(2 * 1024 ** 3)).toBe('2.0 GB');
  });
});
