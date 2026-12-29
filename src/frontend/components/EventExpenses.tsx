import ExpensesCard from './ExpensesCard';

// A linked session's costs live on its Training record; every other event keeps its own. Lines entered before linking still show.
export default function EventExpenses({ entryId, recordId, title }: { entryId?: string; recordId?: string; title: string }) {
  return (
    <>
      {recordId && <ExpensesCard key={recordId} id={recordId} store="climbExpenses" session={title} />}
      {entryId && <ExpensesCard key={entryId} id={entryId} store="eventExpenses" onlyIfAny={Boolean(recordId)} />}
    </>
  );
}
