import { labelCells } from '../../src/frontend/lib/tableLabels';

describe('labelCells', () => {
  it('names each cell after its column, honouring colspan and keeping labels set by hand', () => {
    document.body.replaceChildren();
    const wrap = document.createElement('div');
    wrap.className = 'admin-table';
    const table = wrap.appendChild(document.createElement('table'));
    const head = table.createTHead().insertRow();
    ['Name', 'Status', 'Paid', 'Note'].forEach((h) => { head.appendChild(document.createElement('th')).textContent = h; });
    head.cells[1].append(document.createElement('br'), Object.assign(document.createElement('small'), { textContent: 'change in the account' }));
    const row = table.createTBody().insertRow();
    row.appendChild(document.createElement('th')).textContent = 'Ana';
    const span = row.insertCell(); span.colSpan = 2;
    const set = row.insertCell(); set.dataset.label = 'Officer note';
    document.body.appendChild(wrap);
    labelCells(document.body);
    expect(span.dataset.label).toBe('Status');
    expect(set.dataset.label).toBe('Officer note');
    expect(row.cells[0].hasAttribute('data-label')).toBe(false); // row headers title the card
  });
});
