// Admin-role and officer transitions between two versions of a users/ doc, free of Firestore so they can be tested.
const isAdminDoc = (doc) => doc?.role === "admin";
// Officer = holds BOT, ExeCom or TCom: lets storage.rules show profile photos on the task board.
const isOfficerDoc = (doc) => Array.isArray(doc?.groups) && doc.groups.length > 0;

export function adminTransition(before, after) {
  const wasAdmin = isAdminDoc(before);
  const isAdmin = isAdminDoc(after);
  const isOfficer = isOfficerDoc(after);
  return {
    changed: wasAdmin !== isAdmin || isOfficerDoc(before) !== isOfficer,
    isAdmin,
    isOfficer,
    lostAdmin: wasAdmin && !isAdmin,
    // The owner-held email grant goes with the role.
    clearEmailGrant: !isAdmin && !!after?.canEmailMembers,
  };
}

export function claimsFor(existing, isAdmin, isOfficer = false) {
  const claims = { ...existing };
  if (isAdmin) claims.admin = true;
  else delete claims.admin;
  if (isOfficer) claims.officer = true;
  else delete claims.officer;
  return claims;
}
