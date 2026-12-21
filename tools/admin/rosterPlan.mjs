// What the roster import writes (import-roster.mjs). Fills blanks only; a number already on another account wins.
// Batch comes from the directory's Training Batch, never the number prefix (pandemic batches differ).
export const placeholderEmail = (memberNo) => `no-email+${memberNo}@metropolitanms.invalid`;

const MEMBER_NO = /^\d{2}-\d{6}$/;
const batchOf = (batch, year) => {
  const y = Number(batch);
  return Number.isInteger(y) && y >= 1994 && y <= year ? y : null;
};

function refusal(user, row, taken) {
  if (!user) return 'account not found';
  if (!MEMBER_NO.test(row.memberNo)) return 'bad membership number';
  const owner = taken.get(row.memberNo);
  if (owner && owner !== row.uid) return `number already on ${owner}`;
  return user.accountType === 'guest' ? 'account is a guest: change by hand' : '';
}

export function mergePatch(user, row, taken, year) {
  const refused = refusal(user, row, taken);
  if (refused) return { patch: {}, notes: [refused] };
  const patch = {};
  const notes = [];
  if (!user.memberNo) patch.memberNo = row.memberNo;
  else if (user.memberNo !== row.memberNo) notes.push(`keeps number ${user.memberNo}`);
  if (!user.accountType) patch.accountType = 'member';
  const batch = batchOf(row.batch, year);
  if (!user.memberSince && batch) patch.memberSince = batch;
  else if (user.memberSince && batch && user.memberSince !== batch) notes.push(`keeps batch ${user.memberSince} (directory ${batch})`);
  if (patch.memberNo) taken.set(row.memberNo, row.uid);
  return { patch, notes };
}

export function createPatch(row, taken, year) {
  if (!MEMBER_NO.test(row.memberNo) || taken.has(row.memberNo) || !row.name?.trim()) return null;
  taken.set(row.memberNo, 'new');
  const batch = batchOf(row.batch, year);
  return {
    displayName: row.name.trim(), email: placeholderEmail(row.memberNo), role: 'member', addedBy: 'roster-import',
    accountType: 'member', memberNo: row.memberNo, ...(batch ? { memberSince: batch } : {}),
  };
}

// Directory nickname onto the account with that membership number; fills only an empty nickname.
export function nicknamePatch(user, nickname) {
  const nick = String(nickname ?? '').trim().slice(0, 60);
  if (!user || !nick) return null;
  if (user.nickname?.trim()) return user.nickname.trim() === nick ? null : { keep: user.nickname.trim() };
  return { nickname: nick };
}
