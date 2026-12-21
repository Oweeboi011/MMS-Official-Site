// What Admin → Accounts shows about sign-in (Users #10): last sign-in, how, email verified, disabled. No tokens or hashes.
const PROVIDERS = { "google.com": "Google", password: "Email and password" };

export function signInSummary(user) {
  const last = user?.metadata?.lastSignInTime ? Date.parse(user.metadata.lastSignInTime) : 0;
  const methods = (user?.providerData ?? []).map((p) => PROVIDERS[p.providerId] ?? p.providerId);
  return { uid: user.uid, lastSignIn: Number.isFinite(last) ? last : 0, methods: [...new Set(methods)], verified: user.emailVerified === true, disabled: user.disabled === true };
}

export const validUid = (uid) => typeof uid === "string" && uid.length > 0 && uid.length <= 128 && !uid.includes("/");
