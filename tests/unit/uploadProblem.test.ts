import { uploadProblem } from '../../src/frontend/components/admin/PosterField';

describe('uploadProblem', () => {
  it('names the likely cause instead of a bare retry', () => {
    expect(uploadProblem({ code: 'storage/unauthorized' })).toMatch(/5 MB|signed out/);
    expect(uploadProblem(new Error('This copy of the site is read-only.'))).toBe('This copy of the site is read-only.');
    expect(uploadProblem(undefined)).toBe('Try again.');
  });
});
