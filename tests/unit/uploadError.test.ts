import { uploadErrorText } from '../../src/frontend/lib/uploadError';

describe('uploadErrorText', () => {
  it('explains Storage refusals in plain words', () => {
    expect(uploadErrorText({ code: 'storage/unauthorized' })).toMatch(/too big|signed out/);
    expect(uploadErrorText({ code: 'storage/retry-limit-exceeded' })).toMatch(/connection/);
    expect(uploadErrorText({ code: 'storage/quota-exceeded' })).toMatch(/admin/);
  });
  it('falls back to the message, then to "Try again."', () => {
    expect(uploadErrorText(new Error('Sign in again to upload.'))).toBe('Sign in again to upload.');
    expect(uploadErrorText(undefined)).toBe('Try again.');
  });
});
