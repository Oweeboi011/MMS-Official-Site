import { EMPTY, MAX, detailsChanged, missingEmergency, neededBlank, toDetails, toPatch, validate } from '../../src/frontend/data/memberDetails';

describe('member details', () => {
  it('reads only known values and drops made-up choices', () => {
    expect(toDetails({ batch: 'Halcon 1994', tribe: 'vikings', experienceLevel: 'pro', mobile: 5 })).toEqual(EMPTY); // batch: no longer a member field
    expect(toDetails(undefined)).toEqual(EMPTY);
  });

  it('reads full name and nickname, trims them, and limits their length', () => {
    expect(toDetails({ fullName: 'Ana Reyes', nickname: 'Annie' })).toMatchObject({ fullName: 'Ana Reyes', nickname: 'Annie' });
    expect(toPatch({ ...EMPTY, nickname: ' Annie ' })).toMatchObject({ nickname: 'Annie', fullName: null });
    expect(validate({ ...EMPTY, nickname: 'x'.repeat(MAX.nickname + 1) })).toMatch(/nickname/);
  });

  it('turns blanks into deletions and trims the rest', () => {
    expect(toPatch({ ...EMPTY, mobile: ' 0917 ', tribe: 'aeta' })).toMatchObject({ mobile: '0917', tribe: 'aeta', address: null });
  });

  it('flags over-long answers and missing emergency contacts', () => {
    expect(validate({ ...EMPTY, ecRelationship: 'x'.repeat(MAX.ecRelationship + 1) })).toMatch(/ecRelationship/);
    expect(validate(EMPTY)).toBe('');
    expect(missingEmergency(EMPTY)).toBe(true);
    expect(missingEmergency({ ...EMPTY, ecName: 'Ana', ecMobile: '0918' })).toBe(false);
  });

  it('tags blank fields a registration needs and spots unsaved edits', () => {
    expect(neededBlank(EMPTY, 'mobile')).toBe(true);
    expect(neededBlank(EMPTY, 'address')).toBe(false);
    expect(neededBlank({ ...EMPTY, mobile: '0917' }, 'mobile')).toBe(false);
    expect(detailsChanged(EMPTY, { ...EMPTY, nickname: ' ' })).toBe(false);
    expect(detailsChanged(EMPTY, { ...EMPTY, nickname: 'Annie' })).toBe(true);
  });
});
