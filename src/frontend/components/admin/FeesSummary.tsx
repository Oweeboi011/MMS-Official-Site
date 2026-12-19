import { amountTotal, feeItemsFromDoc, feeModel, pesoLabel } from '../../data/feeModel';
import { rowsFromForm } from '../../data/records';

const money = (n: number, tba: boolean) => `${pesoLabel(String(n))}${tba ? ' + TBA' : ''}`;

// Live totals while a training session's fees and expenses are edited: what trainees and members joining pay.
export default function FeesSummary({ fees, expenses }: { fees: string; expenses: string }) {
  const { required, optional, total, memberTotal, hasTraineesOnly, hasTba } = feeModel(feeItemsFromDoc(rowsFromForm(fees)));
  const spend = rowsFromForm(expenses).filter((r) => String(r.item ?? '').trim());
  if (!required.length && !optional.length && !spend.length) return null;
  return (
    <dl className="fees-summary editor-span" aria-label="Fees and expenses summary">
      {required.length > 0 && <><dt>Trainees pay</dt><dd>{money(total, hasTba)}</dd></>}
      {hasTraineesOnly && <><dt>Members joining pay</dt><dd>{money(memberTotal, hasTba)}</dd></>}
      {optional.length > 0 && <><dt>Optional, if availed</dt><dd>{optional.length} {optional.length === 1 ? 'item' : 'items'}</dd></>}
      {spend.length > 0 && <><dt>Expected expenses (estimate)</dt><dd>{pesoLabel(String(amountTotal(spend.map((r) => String(r.amount ?? '')))))}</dd></>}
    </dl>
  );
}
