// Read-only comparison of legacy Firestore and sign-in accounts against the target project.
//   node tools/admin/copy-old-data.mjs [--from mms-open-climbs] --project <id> [--overwrite] [--only a,b]
import { planCopy } from './copyPlan.mjs';
import { args, connect, connectNamed, main } from './firebaseAdmin.mjs';
import { createRequire } from 'node:module';

const adminRequire = createRequire(new URL('../../src/backend/functions/package.json', import.meta.url));
const { getAuth } = adminRequire('firebase-admin/auth');
const { getApp } = adminRequire('firebase-admin/app');

const ORDER = ['users', 'memberDetails', 'climbPrivate', 'climbInternal', 'climbExpenses', 'registrations', 'releaseNotes', 'auditLog', 'notifications', 'failedRequests', 'pageViews'];

const flagValue = (name) => {
  const at = process.argv.indexOf(name);
  return at >= 0 ? process.argv[at + 1] : undefined;
};

async function allUsers(auth) {
  const users = [];
  let page = await auth.listUsers(1000);
  for (;;) {
    users.push(...page.users);
    if (!page.pageToken) return users;
    page = await auth.listUsers(1000, page.pageToken);
  }
}

// Skip an account already here (same uid, unless --overwrite upserts it) or whose email another uid already holds.
function shouldSkip(user, have, overwrite) {
  if (have.uids.has(user.uid)) return !overwrite;
  return Boolean(user.email) && have.emails.has(user.email.toLowerCase());
}

async function compareAccounts(oldApp, newApp, overwrite) {
  const here = await allUsers(getAuth(newApp));
  const have = { uids: new Set(here.map((u) => u.uid)), emails: new Set(here.flatMap((u) => (u.email ? [u.email.toLowerCase()] : []))) };
  const all = await allUsers(getAuth(oldApp));
  const records = all.filter((u) => !shouldSkip(u, have, overwrite));
  const google = records.filter((r) => r.providerData.some((p) => p.providerId === 'google.com')).length;
  console.log(`sign-in accounts: ${records.length} proposed (${google} with Google) · ${all.length - records.length} unchanged`);
}

async function compareCollection(name, old, target, overwrite) {
  const source = (await old.collection(name).select().get()).docs.map((d) => ({ id: d.id }));
  const existing = new Set((await target.collection(name).select().get()).docs.map((d) => d.id));
  const plan = planCopy(source, existing, overwrite);
  console.log(`${name.padEnd(16)} ${String(source.length).padStart(5)} · create ${plan.create.length} · overwrite ${plan.overwrite.length} · leave ${plan.skip.length}`);
}

await main(async () => {
  const { project, flags } = args();
  if (flags.includes('--apply')) throw new Error('The legacy account and registration import is retired. This tool is read-only; use a reviewed migration.');
  const from = flagValue('--from') ?? 'mms-open-climbs';
  if (from === project) throw new Error('--from and --project must be different projects.');
  const only = flagValue('--only')?.split(',');
  const overwrite = flags.includes('--overwrite');
  const target = connect(project).db;
  const old = connectNamed('old', from);
  console.log(`${from} → ${project} (read-only)`);
  if (!only || only.includes('accounts')) await compareAccounts(getApp('old'), getApp(), overwrite);
  for (const name of ORDER.filter((n) => !only || only.includes(n))) await compareCollection(name, old, target, overwrite);
});
