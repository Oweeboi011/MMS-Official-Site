import { Link } from 'react-router-dom';
import { SIGN_UP } from '../data/joinLinks';
import { useHeading } from '../services/useSiteData';

// Why a free account, with the button; `back` returns the person to this page after signing up.
export default function AccountNudge({ back, compact = false }: { back?: string; compact?: boolean }) {
  const h = useHeading('accountBenefits');
  return (
    <div className={compact ? 'account-nudge is-compact' : 'account-nudge'}>
      {!compact && h.eyebrow && <div className="eyebrow">{h.eyebrow}</div>}
      <strong>{h.title}</strong>
      {h.intro && <p>{h.intro}</p>}
      {!compact && <Link className="btn btn-primary" to={SIGN_UP} state={back ? { back } : undefined}>Create a free account</Link>}
    </div>
  );
}
