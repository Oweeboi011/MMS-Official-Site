import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { orderProblem, orderTotal, MAX_QTY, type MerchItem, type OrderLine } from '../../data/merch';
import { peso } from '../../lib/peso';
import type { Account } from '../../services/auth';
import { placeOrder } from '../../services/merch';
import { useSiteSettings } from '../../services/useSiteData';


// Sizes and quantities for one pre-order; payment comes after, in My orders.
export default function OrderForm({ item, account }: { item: MerchItem; account: Account }) {
  const mms = useSiteSettings().payTo;
  const sizes = item.sizes.length ? item.sizes : ['One size'];
  const [qty, setQty] = useState<Record<string, number>>({});
  const [name, setName] = useState(account.profileName || account.name || '');
  const [mobile, setMobile] = useState('');
  const [state, setState] = useState<'idle' | 'saving' | 'done'>('idle');
  const [message, setMessage] = useState('');
  const lines: OrderLine[] = sizes.map((size) => ({ size, qty: qty[size] ?? 0 }));
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const problem = orderProblem(item.sizes.length ? item : { ...item, sizes }, lines) || (name.trim() ? '' : 'Enter your name.');
    if (problem) return setMessage(problem);
    setState('saving');
    setMessage('');
    try {
      await placeOrder(item, { uid: account.uid, email: account.email, name, mobile }, lines, mms);
      setState('done');
    } catch (err) {
      setState('idle');
      setMessage(`Order not placed. ${(err as Error).message}`);
    }
  };
  if (state === 'done') {
    return <div role="status" className="register-section"><h3>Order placed.</h3><p>Pay by GCash and upload the receipt in My orders. The officers confirm it there.</p><Link className="btn btn-primary" to="/account/orders">My orders</Link></div>;
  }
  return (
    <form className="register-section merch-order" onSubmit={(e) => void submit(e)} noValidate>
      <h3>Order</h3>
      <div className="merch-sizes">
        {sizes.map((size) => (
          <label key={size} className="editor-field">{size}
            <input type="number" min={0} max={MAX_QTY} inputMode="numeric" value={qty[size] ?? 0} onChange={(e) => setQty((q) => ({ ...q, [size]: Math.max(0, Math.floor(Number(e.target.value) || 0)) }))} />
          </label>
        ))}
      </div>
      <label className="editor-field">Name for the order<input value={name} maxLength={120} onChange={(e) => setName(e.target.value)} /></label>
      <label className="editor-field">Mobile (for claiming)<input value={mobile} maxLength={30} inputMode="tel" onChange={(e) => setMobile(e.target.value)} /></label>
      <p className="fee-total"><span>Total</span><strong>{peso(orderTotal(item.price, lines))}</strong></p>
      {message && <p className="field-error" role="alert">{message}</p>}
      <button type="submit" className="btn btn-primary" disabled={state === 'saving'}>{state === 'saving' ? 'Placing order…' : 'Place order'}</button>
    </form>
  );
}
