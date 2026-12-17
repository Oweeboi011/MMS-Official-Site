// Removes download tokens from private uploads so old `token=` links stop working; the app opens them signed in
// (security review 2026-12-15). Dry run unless --apply; --backup <file> saves name→token first.
//   node tools/admin/revoke-private-tokens.mjs [--apply] --backup <file> [--project <id>]
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { args, connect, main } from './firebaseAdmin.mjs';

const adminRequire = createRequire(new URL('../../src/backend/functions/package.json', import.meta.url));
const { getStorage } = adminRequire('firebase-admin/storage');

const PRIVATE = ['payment-proofs/', 'merch-receipts/', 'registration-form-uploads/', 'medical-cert-uploads/', 'permit-uploads/', 'waiver-doc-uploads/'];
const KEY = 'firebaseStorageDownloadTokens';

await main(async () => {
  const { project, flags, positional } = args();
  connect(project);
  const bucket = getStorage().bucket(`${project}.firebasestorage.app`);
  const tokened = [];
  for (const prefix of PRIVATE) {
    const [files] = await bucket.getFiles({ prefix });
    const hit = files.filter((f) => f.metadata.metadata?.[KEY]);
    console.log(`${prefix} ${hit.length} with token of ${files.length}`);
    tokened.push(...hit);
  }
  console.log(`total with token: ${tokened.length}`);
  if (!flags.includes('--apply')) return console.log('Dry run. Add --apply --backup <file> to revoke.');
  const backup = positional[0];
  if (!backup) throw new Error('--apply needs a backup file path.');
  writeFileSync(backup, JSON.stringify(Object.fromEntries(tokened.map((f) => [f.name, f.metadata.metadata[KEY]])), null, 1));
  for (const f of tokened) await f.setMetadata({ metadata: { [KEY]: null } });
  console.log(`revoked ${tokened.length}; backup ${backup}`);
});
