import { args, connect, main } from './firebaseAdmin.mjs';

const validId = (id, max) => typeof id === 'string' && id.length > 0 && id.length <= max && !id.includes('/') && id !== '.' && id !== '..';
const keyOf = (uid, climbId) => JSON.stringify([uid, climbId]);

function existingClaims(docs, pairs) {
  const claims = new Map();
  for (const claim of docs) {
    const parts = claim.ref.path.split('/');
    if (parts.length !== 4 || parts[0] !== 'registrationClaims' || parts[2] !== 'climbs') continue;
    const key = keyOf(parts[1], parts[3]);
    const reg = pairs.get(key);
    if (!reg || claim.get('registrationId') !== reg.id) throw new Error('An existing registration claim has no matching registration; resolve it before migration.');
    claims.set(key, claim);
  }
  return claims;
}

function checkRosters(snapshots, pairs) {
  for (const snapshot of snapshots) {
    for (const climb of snapshot.docs) {
      const roster = climb.get('registeredUserIds');
      if (roster == null) continue;
      if (!Array.isArray(roster) || roster.some((uid) => {
        const reg = pairs.get(keyOf(uid, climb.id));
        return !validId(uid, 128) || !reg || !['pending', 'confirmed'].includes(reg.get('status'));
      })) {
        throw new Error(`Roster ${climb.ref.path} has invalid entries or entries without a matching active registration; reconcile them before migration.`);
      }
    }
  }
}

async function plan(db) {
  const [registrations, allClimbs, climbs, internal] = await Promise.all([
    db.collection('registrations').get(),
    db.collectionGroup('climbs').select('registrationId').get(),
    db.collection('climbs').select('registeredUserIds').get(),
    db.collection('climbInternal').select('registeredUserIds').get(),
  ]);
  const pairs = new Map();
  for (const reg of registrations.docs) {
    const { userId, climbId } = reg.data();
    if (userId == null || userId === '') continue;
    if (!validId(userId, 128) || !validId(climbId, 1000)) throw new Error(`Registration ${reg.id} has invalid account or climb IDs.`);
    const key = keyOf(userId, climbId);
    if (pairs.has(key)) throw new Error(`Registrations ${pairs.get(key).id} and ${reg.id} share an account and climb; resolve them before migration.`);
    pairs.set(key, reg);
  }
  checkRosters([climbs, internal], pairs);
  const claims = existingClaims(allClimbs.docs, pairs);
  return [...pairs.entries()].filter(([key]) => !claims.has(key)).map(([key, reg]) => {
    const [uid, climbId] = JSON.parse(key);
    return { reg, claim: db.doc(`registrationClaims/${uid}/climbs/${climbId}`) };
  });
}

await main(async () => {
  const { project, flags, positional } = args();
  if (positional.length || flags.some((flag) => !['--apply', '--confirm-writes-paused'].includes(flag))) {
    throw new Error('Use --project <id> and optional --apply --confirm-writes-paused.');
  }
  const apply = flags.includes('--apply');
  if (apply && !flags.includes('--confirm-writes-paused')) throw new Error('Apply requires --confirm-writes-paused.');
  const { db } = connect(project);
  const pending = await plan(db);
  console.log(`${apply ? 'Applying' : 'Dry run:'} ${pending.length} registration claims.`);
  if (!apply) return;
  for (const { reg, claim } of pending) {
    await db.runTransaction(async (tx) => {
      const [current, owner] = await Promise.all([tx.get(reg.ref), tx.get(claim)]);
      if (!current.exists || !current.updateTime.isEqual(reg.updateTime) || owner.exists) {
        throw new Error('A registration or claim changed during migration; keep writes paused and rerun the dry run.');
      }
      tx.create(claim, { registrationId: reg.id });
    });
  }
  console.log('Registration claims applied.');
});
