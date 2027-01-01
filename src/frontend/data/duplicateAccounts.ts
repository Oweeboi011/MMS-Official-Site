// Possible duplicate accounts (owner ask 2026-12-17): same person signed up twice. Flags only; admins decide.
interface Account { uid: string; email: string; name: string; membership?: { memberNo: string } }

// Gmail ignores dots and anything after "+", so a.b+x@gmail.com is ab@gmail.com.
export function emailKey(email: string): string {
  const [user = '', domain = ''] = email.trim().toLowerCase().split('@');
  const gmail = domain === 'gmail.com' || domain === 'googlemail.com';
  return gmail ? `${user.split('+')[0].replaceAll('.', '')}@gmail.com` : `${user}@${domain}`;
}

// Name words in any order, case and punctuation ignored: "Dela Cruz, Juan" = "juan dela cruz".
export function nameKey(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(' ').filter(Boolean).sort().join(' ');
}

// uid → why it looks like a duplicate ("Same email as …", "Same membership no. as …", "Same name as …").
export function duplicateReasons(accounts: Account[]): Map<string, string> {
  const out = new Map<string, string>();
  const group = (key: (a: Account) => string, why: string) => {
    const by = new Map<string, Account[]>();
    for (const a of accounts) {
      const k = key(a);
      if (k) by.set(k, [...(by.get(k) ?? []), a]);
    }
    for (const list of by.values()) {
      if (list.length < 2) continue;
      for (const a of list) {
        const others = list.filter((o) => o.uid !== a.uid).map((o) => o.email || o.name || o.uid).join(', ');
        if (!out.has(a.uid)) out.set(a.uid, `${why} ${others}`);
      }
    }
  };
  group((a) => (a.email.includes('@') ? emailKey(a.email) : ''), 'Same email as');
  group((a) => a.membership?.memberNo?.trim() ?? '', 'Same membership no. as');
  group((a) => (nameKey(a.name).includes(' ') ? nameKey(a.name) : ''), 'Same name as'); // one-word names are too common
  return out;
}
