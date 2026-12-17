// Site-role transitions between two versions of a users/ doc, free of Firestore so they can be tested.
// Committee = admin (ADR 0021): BOT, ExeCom and TCom members are admins; nobody else is.
const COMMITTEES = ["bot", "execom", "tcom"];
const onCommittee = (doc) => Array.isArray(doc?.groups) && doc.groups.some((g) => COMMITTEES.includes(g));

// The role a groups change calls for, or null: joining a committee makes an admin, leaving every committee ends it.
export function roleForGroups(before, after) {
  if (!after) return null;
  if (onCommittee(after)) return after.role === "admin" ? null : "admin";
  return onCommittee(before) && after.role === "admin" ? "member" : null;
}

// Claims storage.rules reads (it can't read this Firestore database): admin, or contributor (climbs only).
const claimRole = (doc) => (doc?.role === "admin" || doc?.role === "contributor" ? doc.role : "");

export function adminTransition(before, after) {
  const was = claimRole(before);
  const now = claimRole(after);
  return {
    changed: was !== now,
    role: now,
    lostAccess: was !== "" && now !== "admin" && was !== now,
    // The owner-held email grant goes with the admin role.
    clearEmailGrant: now !== "admin" && !!after?.canEmailMembers,
  };
}

export function claimsFor(existing, role) {
  const claims = { ...existing };
  delete claims.admin;
  delete claims.contributor;
  if (role) claims[role] = true;
  return claims;
}
