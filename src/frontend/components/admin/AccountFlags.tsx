// What needs a look on an account, one line each: sign-in disabled, possible duplicate, missing details.
export default function AccountFlags({ disabled, dupe, missing = [] }: { disabled?: boolean; dupe?: string; missing?: string[] }) {
  const flags = [disabled && 'Sign-in disabled', dupe && `Possible duplicate: ${dupe}`, missing.length > 0 && `Missing: ${missing.join(', ')}`];
  return <>{flags.map((flag) => flag && <small key={flag} className="dupe-tag">⚠ {flag}</small>)}</>;
}
