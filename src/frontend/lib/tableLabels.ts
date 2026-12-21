// Phones show table rows as cards (no sideways scroll); each cell needs its column name to make sense on its own.
const TABLES = '.admin-table table, .table-wrap table, .records table';

// The column name only: a header's <br> or <small> note ("change in the account") stays out of the label.
function headText(th: HTMLTableCellElement): string {
  let text = '';
  for (const node of th.childNodes) {
    if (node.nodeName === 'BR' || node.nodeName === 'SMALL') break;
    text += node.textContent ?? '';
  }
  return text.trim();
}

export function labelCells(root: ParentNode): void {
  root.querySelectorAll<HTMLTableElement>(TABLES).forEach((table) => {
    const heads = [...(table.tHead?.rows[0]?.cells ?? [])].map(headText);
    if (!heads.some(Boolean)) return;
    [...table.tBodies].flatMap((body) => [...body.rows]).forEach((row) => {
      let col = 0;
      [...row.cells].forEach((cell) => {
        if (cell.tagName === 'TD' && heads[col] && !cell.hasAttribute('data-label')) cell.setAttribute('data-label', heads[col]);
        col += cell.colSpan;
      });
    });
  });
}

// Labels tables now and whenever the page changes; returns a stop function.
export function watchTableLabels(root: HTMLElement = document.body): () => void {
  let queued = 0;
  const run = () => { queued = 0; labelCells(root); };
  const observer = new MutationObserver(() => { if (!queued) queued = requestAnimationFrame(run); });
  observer.observe(root, { childList: true, subtree: true });
  run();
  return () => { observer.disconnect(); cancelAnimationFrame(queued); };
}
