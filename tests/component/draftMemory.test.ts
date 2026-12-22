import { readDraft, writeDraft } from '../../src/frontend/lib/draftMemory';

describe('draft memory', () => {
  it('keeps a draft for the tab and forgets it when cleared', () => {
    writeDraft('closeout:c1', { draft: { narrative: 'hi' }, revision: 2 });
    expect(readDraft('closeout:c1')).toEqual({ draft: { narrative: 'hi' }, revision: 2 });
    writeDraft('closeout:c1', null);
    expect(readDraft('closeout:c1')).toBeNull();
  });
  it('ignores a corrupt saved value', () => {
    sessionStorage.setItem('mms:draft:bad', '{');
    expect(readDraft('bad')).toBeNull();
  });
});
