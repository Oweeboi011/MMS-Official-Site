import { feeItemsFromDoc, feeModel, pesoLabel } from '../../data/feeModel';
import { rowsFromForm } from '../../data/records';

const money = (n: number, tba: boolean) => `${pesoLabel(String(n))}${tba ? ' + TBA' : ''}`;

// Live totals while a training session's fees are edited: what trainees and members joining pay.
export default function FeesSummary({ fees }: { fees: string }) {
  const { required, optional, total, memberTotal, hasTraineesOnly, hasTba } = feeModel(feeItemsFromDoc(rowsFromForm(fees)));
  if (!required.length && !optional.length) return null;
  return (
    <dl className="fees-summary editor-span" aria-label="Fees summary">
      {required.length > 0 && <><dt>Trainees pay</dt><dd>{money(total, hasTba)}</dd></>}
      {hasTraineesOnly && <><dt>Members joining pay</dt><dd>{money(memberTotal, hasTba)}</dd></>}
      {optional.length > 0 && <><dt>Optional, if availed</dt><dd>{optional.length} {optional.length === 1 ? 'item' : 'items'}</dd></>}
    </dl>
  );
}
