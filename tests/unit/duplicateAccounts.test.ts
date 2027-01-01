import { duplicateReasons, emailKey, nameKey } from '../../src/frontend/data/duplicateAccounts';

const a = (uid: string, email: string, name: string) => ({ uid, email, name });

describe('duplicate accounts', () => {
  it('treats Gmail dots and +tags as one address, other domains as typed', () => {
    expect(emailKey('Ju.an+mms@Gmail.com')).toBe('juan@gmail.com');
    expect(emailKey('ju.an@yahoo.com')).toBe('ju.an@yahoo.com');
  });
  it('matches names in any order, ignoring case and commas', () => {
    expect(nameKey('Dela Cruz, Juan')).toBe(nameKey('juan dela cruz'));
  });
  it('flags same email or same full name, not one-word names or distinct people', () => {
    const r = duplicateReasons([
      a('1', 'juan@gmail.com', 'Juan Dela Cruz'), a('2', 'j.uan@gmail.com', 'JDC'),
      a('3', 'x@y.com', 'Ana Reyes'), a('4', 'z@y.com', 'reyes ana'),
      a('5', 'p@y.com', 'Ben'), a('6', 'q@y.com', 'Ben'), a('7', 'r@y.com', 'Carl Lim'),
    ]);
    expect([...r.keys()].sort()).toEqual(['1', '2', '3', '4']);
    expect(r.get('1')).toBe('Same email as j.uan@gmail.com');
    expect(r.get('3')).toBe('Same name as z@y.com');
    const numbered = duplicateReasons([{ ...a('8', 'm@y.com', 'Mau R'), membership: { memberNo: '13-1' } }, { ...a('9', 'n@y.com', 'Romarate'), membership: { memberNo: '13-1' } }, { ...a('10', 'o@y.com', 'X'), membership: { memberNo: '' } }]);
    expect([...numbered]).toEqual([['8', 'Same membership no. as n@y.com'], ['9', 'Same membership no. as m@y.com']]);
  });
});
