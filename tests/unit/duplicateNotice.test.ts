import { describe, expect, it } from 'vitest';
import { duplicateNotice } from '../../src/frontend/data/duplicateNotice';

describe('duplicateNotice', () => {
  it('says nothing without matches', () => expect(duplicateNotice([])).toBe(''));
  it('names the masked email and asks for one email', () => {
    expect(duplicateNotice([{ email: 'p•••••0@gmail.com' }])).toBe('Heads up: another account with your name uses p•••••0@gmail.com. Please sign in with one email only. Ask an admin (Join MMS → Ask about membership) to merge them.');
  });
  it('mentions a roster record', () => {
    expect(duplicateNotice([{ roster: true }])).toContain('an MMS roster record has your name. An admin can link it');
  });
});
