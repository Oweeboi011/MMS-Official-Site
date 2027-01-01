import { payToOr } from '../data/payTo';
import type { ClimbPayTo } from '../services/useClimbPayTo';
import { useSiteSettings } from '../services/useSiteData';
import GcashButton from './GcashModal';

// Where to send money (ADR 0007, 0019): the climb's or order's own GCash, else the MMS QR from Site settings.
export default function PayTo({ pay: own, what }: { pay: ClimbPayTo; what: string }) {
  const mms = useSiteSettings().payTo;
  if (own === undefined) return <p role="status">Loading payment details…</p>;
  if (own === 'failed') return <p className="field-error" role="alert">Payment details didn’t load. Reload the page, or ask the climb officers where to pay.</p>;
  const pay = payToOr(own, mms);
  if (!pay) return <p className="climb-muted">Payment details for this {what} aren’t posted yet. The officers will share them.</p>;
  return (
    <div className="pay-to">
      {pay.qrUrl && <img src={pay.qrUrl} alt={`MMS GCash / QR Ph code for this ${what}`} width={180} height={180} />}
      <p>{pay.name && <>Account name: <strong>{pay.name}</strong><br /></>}{pay.number && <>GCash number: <strong>{pay.number}</strong></>}</p>
      <p className="climb-muted">Scan with GCash, Maya or any bank app (QR Ph), then upload the receipt here.</p>
      {pay.qrUrl && <p><GcashButton payTo={pay} label="Enlarge the QR code" /></p>}
    </div>
  );
}
