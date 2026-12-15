import type { ReactNode } from 'react';

// One table look for lists of like items: a hidden caption names it, the first cell of each row can be a row header.
// num: header labels of number columns, right-aligned over their figures.
export default function DataTable({ caption, head, num = [], className = '', children }: { caption: string; head: string[]; num?: readonly string[]; className?: string; children: ReactNode }) {
  return (
    // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a scrollable region must be keyboard focusable
    <div className={`admin-table ${className}`.trim()} role="region" aria-label={caption} tabIndex={0}>
      <table>
        <caption className="sr-only">{caption}</caption>
        <thead><tr>{head.map((h) => <th key={h} scope="col" className={num.includes(h) ? 'num' : undefined}>{h}</th>)}</tr></thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}
