import { describe, expect, it } from 'vitest';
import { privateDetailIn } from '../../src/frontend/data/publicText';
import { climbsSpec } from '../../src/frontend/data/climbSchema';
import { privateFileUrl, storagePathOf } from '../../src/frontend/lib/storageUrl';

describe('private file links (security review 2026-12-15)', () => {
  it('saves no token and reads the path back, from old token links too', () => {
    const url = privateFileUrl('b.firebasestorage.app', 'payment-proofs/c1/u1/1_receipt.jpg');
    expect(url).toBe('https://firebasestorage.googleapis.com/v0/b/b.firebasestorage.app/o/payment-proofs%2Fc1%2Fu1%2F1_receipt.jpg?alt=media');
    expect(url).not.toMatch(/token=/);
    expect(storagePathOf(url)).toBe('payment-proofs/c1/u1/1_receipt.jpg');
    expect(storagePathOf(`${url}&token=abc`)).toBe('payment-proofs/c1/u1/1_receipt.jpg');
    expect(storagePathOf('https://evil.example/o/x')).toBe('');
  });
});

describe('public climb announcements', () => {
  it('spots meeting links, passcodes and mobile numbers', () => {
    expect(privateDetailIn('Join https://us02web.zoom.us/j/123')).toMatch(/meeting/);
    expect(privateDetailIn('Passcode: mms')).toMatch(/meeting/);
    expect(privateDetailIn('Text the TL at 0917 123 4567')).toMatch(/phone/);
    expect(privateDetailIn('+639171234567')).toMatch(/phone/);
    expect(privateDetailIn('Assembly 4:00 AM at Jollibee, 2026-12-20')).toBeNull();
  });

  it('refuses to save a climb whose announcements have them', () => {
    const v = { title: 'Nasugbu', announcements: JSON.stringify([{ message: 'Zoom: https://zoom.us/j/1', pinned: false }]) };
    expect(climbsSpec.check?.(v)).toMatch(/Announcements are public/);
    expect(climbsSpec.check?.({ title: 'Nasugbu', startDate: '2026-12-20', announcements: '[]' })).toBeNull();
  });
});
