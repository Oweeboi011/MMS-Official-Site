import { describe, expect, it } from 'vitest';
import { toSettings } from '../../src/frontend/data/liveContent';
import { payToCopy, payToOf, payToOr } from '../../src/frontend/data/payTo';

describe('where to pay (ADR 0019)', () => {
  it('reads GCash fields, https QR only, null when blank', () => {
    expect(payToOf({ gcashName: ' MMS ', gcashQrUrl: 'https://x/qr.png' })).toEqual({ name: 'MMS', number: '', qrUrl: 'https://x/qr.png' });
    expect(payToOf({ gcashQrUrl: 'javascript:alert(1)' })).toBeNull();
    expect(payToCopy({ number: '0917' })).toEqual({ name: '', number: '0917', qrUrl: '' });
    expect(payToCopy(undefined)).toBeNull();
  });

  it('uses the MMS QR from Site settings unless the climb or item has its own', () => {
    const mms = toSettings({ gcashName: 'MMS', gcashQrUrl: 'https://x/mms.png' }).payTo;
    const own = { name: 'Climb', number: '0918', qrUrl: '' };
    expect(payToOr(null, mms)).toEqual({ name: 'MMS', number: '', qrUrl: 'https://x/mms.png' });
    expect(payToOr(own, mms)).toBe(own);
    expect(toSettings({}).payTo).toBeNull();
  });
});
