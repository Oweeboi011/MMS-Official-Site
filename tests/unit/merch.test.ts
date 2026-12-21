import { canCancel, canOrder, canPay, daysToOrder, filterOrders, myOrdersSummary, ordersForItem, pieces, toClaim, orderDoc, orderProblem, ordersCsv, orderWindow, sizeTotals, toMerch, toOrder } from '../../src/frontend/data/merch';

const item = toMerch('m1', { title: 'Climb shirt', price: 450, sizes: ['S', 'M', 'L'], ordersOpen: true, published: true, orderDeadline: '2026-12-20', photos: ['https://x/a.jpg', '/images/local.jpg'] });
const at = (day: string) => new Date(`${day}T12:00:00+08:00`);

describe('merch (ADR 0017)', () => {
  it('reads an item, keeping https photos only', () => {
    expect(item).toMatchObject({ price: 450, sizes: ['S', 'M', 'L'], deadline: '2026-12-20', photos: ['https://x/a.jpg'], payTo: null });
  });

  it('closes orders after the deadline day or when officers untick it', () => {
    expect(canOrder(item, at('2026-12-20'))).toBe(true);
    expect(canOrder(item, at('2026-12-21'))).toBe(false);
    expect(canOrder({ ...item, ordersOpen: false }, at('2026-12-01'))).toBe(false);
    expect(orderWindow(item, at('2026-12-01'))).toBe('Order by Dec 20');
    expect(orderWindow(item, at('2026-12-25'))).toBe('Orders closed');
  });

  it('reads a deadline the public reader decodes to a Date', () => {
    const m = toMerch('m2', { title: 'Cap', price: 1, ordersOpen: true, orderDeadline: new Date('2026-12-19T16:00:00Z') });
    expect(m.deadline).toBe('2026-12-20');
    expect(canOrder(m, at('2026-12-21'))).toBe(false);
  });

  it('copies the GCash details onto the order', () => {
    const m = toMerch('m3', { title: 'Cap', price: 100, gcashName: 'MMS', gcashNumber: '0917' });
    const d = orderDoc(m, { uid: 'u', email: 'a@b.c', name: 'Ana', mobile: '' }, [{ size: '', qty: 1 }], 'now');
    expect(toOrder('o', d).payTo).toEqual({ name: 'MMS', number: '0917', qrUrl: '' });
  });

  it('copies the MMS QR onto the order when the item has no GCash of its own', () => {
    const mms = { name: 'MMS', number: '', qrUrl: 'https://x/mms-qr.png' };
    const own = toMerch('m4', { title: 'Cap', price: 100, gcashNumber: '0918' });
    expect(orderDoc(toMerch('m5', { title: 'Cap', price: 100 }), { uid: 'u', email: 'a@b.c', name: 'Ana', mobile: '' }, [{ size: '', qty: 1 }], 'now', mms).payTo).toEqual(mms);
    expect(orderDoc(own, { uid: 'u', email: 'a@b.c', name: 'Ana', mobile: '' }, [{ size: '', qty: 1 }], 'now', mms).payTo).toEqual(own.payTo);
  });

  it('checks the order and builds the doc with only picked sizes', () => {
    expect(orderProblem(item, [{ size: 'M', qty: 0 }])).toMatch(/at least one/);
    expect(orderProblem(item, [{ size: 'XXL', qty: 1 }])).toMatch(/size/);
    expect(orderProblem(item, [{ size: 'M', qty: 21 }])).toMatch(/up to 20/);
    const d = orderDoc(item, { uid: 'u', email: 'a@b.c', name: ' Ana ', mobile: '0917' }, [{ size: 'S', qty: 0 }, { size: 'M', qty: 2 }], 'now');
    expect(d).toMatchObject({ merchId: 'm1', name: 'Ana', items: [{ size: 'M', qty: 2 }], total: 900, status: 'pending', paymentStatus: 'unpaid' });
  });

  it('totals pieces per size for the supplier, skipping cancelled', () => {
    const orders = [
      toOrder('a', { items: [{ size: 'M', qty: 2 }], paymentStatus: 'verified', status: 'pending', total: 900 }),
      toOrder('b', { items: [{ size: 'M', qty: 1 }, { size: 'L', qty: 1 }], paymentStatus: 'submitted', status: 'pending' }),
      toOrder('c', { items: [{ size: 'S', qty: 5 }], status: 'cancelled' }),
    ];
    expect(sizeTotals(orders)).toEqual([{ size: 'M', all: 3, paid: 2 }, { size: 'L', all: 1, paid: 0 }]);
    expect(ordersCsv([toOrder('d', { name: '=cmd', items: [{ size: 'M', qty: 1 }], total: 450 })]).split('\n')[1]).toMatch(/^"'=cmd"/);
  });

  it('lets the buyer pay while unpaid or rejected, and cancel until a receipt is in', () => {
    const o = toOrder('a', { status: 'pending', paymentStatus: 'rejected' });
    expect(canPay(o)).toBe(true);
    expect(canPay({ ...o, paymentStatus: 'submitted' })).toBe(false);
    expect(canCancel(o)).toBe(true);
    expect(canCancel({ ...o, paymentStatus: 'submitted' })).toBe(false);
    expect(canCancel({ ...o, paymentStatus: 'verified' })).toBe(false);
  });

  it('filters admin orders by what needs doing and by buyer', () => {
    const orders = [
      toOrder('a', { name: 'Ana', email: 'ana@x.com', paymentStatus: 'submitted', status: 'pending' }),
      toOrder('b', { name: 'Ben', mobile: '0917', paymentStatus: 'rejected', status: 'pending' }),
      toOrder('c', { name: 'Cy', paymentStatus: 'verified', status: 'pending' }),
      toOrder('d', { name: 'Di', status: 'cancelled' }),
    ];
    const ids = (view: string, text = '') => filterOrders(orders, view, text).map((o) => o.id);
    expect(ids('')).toEqual(['a', 'b', 'c', 'd']);
    expect(ids('check')).toEqual(['a']);
    expect(ids('unpaid')).toEqual(['b']);
    expect(ids('paid')).toEqual(['c']);
    expect(ids('cancelled')).toEqual(['d']);
    expect(ids('', '0917')).toEqual(['b']);
    expect(ids('', 'ANA@')).toEqual(['a']);
  });

  it('sums what a buyer still owes and has paid', () => {
    const orders = [
      toOrder('a', { status: 'pending', paymentStatus: 'unpaid', total: 450 }),
      toOrder('b', { status: 'pending', paymentStatus: 'rejected', total: 900 }),
      toOrder('c', { status: 'pending', paymentStatus: 'verified', total: 450 }),
      toOrder('d', { status: 'pending', paymentStatus: 'submitted', total: 450 }),
      toOrder('e', { status: 'cancelled', total: 450 }),
    ];
    expect(myOrdersSummary(orders)).toEqual({ orders: 4, toPay: 1350, paid: 450, cancelled: 1 });
  });

  it('counts the days left to order, pieces and earlier orders for an item', () => {
    expect(daysToOrder(item, at('2026-12-18'))).toBe(3);
    expect(daysToOrder(item, at('2026-12-20'))).toBe(1);
    expect(daysToOrder(item, at('2026-12-21'))).toBeNull();
    expect(pieces([{ size: 'S', qty: 2 }, { size: 'M', qty: 1 }])).toBe(3);
    const orders = [toOrder('a', { merchId: 'm1', status: 'pending' }), toOrder('b', { merchId: 'm1', status: 'cancelled' }), toOrder('c', { merchId: 'm2', status: 'pending' })];
    expect(ordersForItem(orders, 'm1').map((o) => o.id)).toEqual(['a']);
  });

  it('lists paid orders still to hand over, and filters them', () => {
    const ts = { toMillis: () => 1 };
    const orders = [toOrder('a', { status: 'pending', paymentStatus: 'verified' }), toOrder('b', { status: 'pending', paymentStatus: 'verified', claimedAt: ts }), toOrder('c', { status: 'pending', paymentStatus: 'unpaid' })];
    expect(toClaim(orders).map((o) => o.id)).toEqual(['a']);
    expect(filterOrders(orders, 'unclaimed', '').map((o) => o.id)).toEqual(['a']);
    expect(orders[1].claimedAt).toBe(1);
  });
});
