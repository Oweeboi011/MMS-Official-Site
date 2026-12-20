// Read-only inventory for a verified legacy account. This cannot transfer account-owned records.
//   node tools/admin/move-account-data.mjs <old uid> --project <id>
import { args, connect, main } from './firebaseAdmin.mjs';

const COLLECTIONS = ['registrations', 'climbs', 'climbInternal', 'climbPrivate', 'eventRsvps', 'groupMembers', 'tasks'];

function referencesAccount(value, uid) {
  if (value === uid) return true;
  if (Array.isArray(value)) return value.some((item) => referencesAccount(item, uid));
  if (!value || Object.getPrototypeOf(value) !== Object.prototype) return false;
  return Object.values(value).some((item) => referencesAccount(item, uid));
}

await main(async () => {
  const { project, flags, positional: [uid] } = args();
  if (flags.includes('--apply')) throw new Error('Legacy account moves are retired. This tool is read-only; use the reviewed account reconciliation procedure.');
  if (!uid) throw new Error('Provide the verified legacy account ID to inventory.');
  const { db } = connect(project);
  for (const col of COLLECTIONS) {
    const { docs } = await db.collection(col).get();
    const matches = docs.filter((d) => d.id === uid || referencesAccount(d.data(), uid)).length;
    console.log(`${col}: ${matches} matching records`);
  }
});
