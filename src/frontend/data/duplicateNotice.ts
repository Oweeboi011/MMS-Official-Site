// Wording for the sign-in duplicate warning; masked emails only.
export type Match = { email: string } | { roster: true };

export function duplicateNotice(matches: readonly Match[]): string {
  if (!matches.length) return '';
  const emails = matches.flatMap((m) => ('email' in m ? [m.email] : []));
  const roster = matches.some((m) => 'roster' in m);
  const parts = [
    emails.length ? `another account with your name uses ${emails.join(', ')}` : '',
    roster ? 'an MMS roster record has your name' : '',
  ].filter(Boolean);
  const advice = emails.length ? 'Please sign in with one email only.' : 'An admin can link it to this account.';
  return `Heads up: ${parts.join(', and ')}. ${advice} Ask an admin (Join MMS → Ask about membership) to merge them.`;
}
