import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { INTERESTS, emptyInquiry, inquiryProblem, type Interest, type InquiryForm as Form } from '../data/inquiry';
import { inquiriesOpen, sendInquiry } from '../services/inquiry';
import { useAccount } from '../services/useAccount';
import AccountNudge from './AccountNudge';


// L2: ask the organization about membership; officers read it in Admin. An account comes first (owner 2026-12-09), so the
// message is tied to someone officers can find; name and email start from the account. Hidden where writes are off.
// title/back: the Contact page asks in general and returns there after sign-in.
export default function InquiryForm({ title = 'Ask us about membership', back = '/membership/join#inquiry' }: { title?: string; back?: string }) {
  const account = useAccount();
  if (!inquiriesOpen) return null;
  if (account.status === 'loading') return <section className="shell inquiry" id="inquiry"><p role="status">Checking your sign-in…</p></section>;
  if (account.status !== 'signedIn') {
    return (
      <section className="shell inquiry" id="inquiry">
        <h2>{title}</h2>
        <p>Create a free account first (or sign in): officers reply to it, and you can join open climbs with it while you decide.</p>
        <AccountNudge back={back} />
        <p><Link to="/account/sign-in" state={{ back }}>I already have an account: sign in</Link></p>
      </section>
    );
  }
  return <Form title={title} uid={account.account.uid} name={account.account.profileName || account.account.name || ''} email={account.account.email} />;
}

function Form({ title, uid, name, email }: { title: string; uid: string; name: string; email: string }) {
  const [form, setForm] = useState<Form>(() => ({ ...emptyInquiry, name, email }));
  const [state, setState] = useState<{ busy: boolean; sent: boolean; message: string }>({ busy: false, sent: false, message: '' });
  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm((f) => ({ ...f, [key]: value }));
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const problem = inquiryProblem(form);
    if (problem) return setState({ busy: false, sent: false, message: problem });
    setState({ busy: true, sent: false, message: 'Sending…' });
    try {
      await sendInquiry(form, uid);
      setForm({ ...emptyInquiry, name, email });
      setState({ busy: false, sent: true, message: 'Thank you. An officer will reply to your email.' });
    } catch (err) {
      setState({ busy: false, sent: false, message: `Not sent: ${(err as Error).message}` });
    }
  };
  return (
    <section className="shell inquiry" id="inquiry">
      <h2>{title}</h2>
      <form onSubmit={(e) => void submit(e)} noValidate>
        <label htmlFor="inq-name">Name</label>
        <input id="inq-name" maxLength={120} autoComplete="name" value={form.name} onChange={(e) => set('name', e.target.value)} />
        <label htmlFor="inq-email">Email</label>
        <input id="inq-email" type="email" maxLength={200} autoComplete="email" value={form.email} onChange={(e) => set('email', e.target.value)} />
        <label htmlFor="inq-phone">Mobile (optional)</label>
        <input id="inq-phone" type="tel" maxLength={40} autoComplete="tel" value={form.phone} onChange={(e) => set('phone', e.target.value)} />
        <label htmlFor="inq-interest">About</label>
        <select id="inq-interest" value={form.interest} onChange={(e) => set('interest', e.target.value as Interest)}>
          {INTERESTS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
        <label htmlFor="inq-message">Message</label>
        <textarea id="inq-message" rows={5} maxLength={2000} value={form.message} onChange={(e) => set('message', e.target.value)} />
        <label className="check"><input type="checkbox" checked={form.consent} onChange={(e) => set('consent', e.target.checked)} /> <span>I agree MMS may use these details to reply (<Link to="/privacy">privacy notice</Link>).</span></label>
        {state.message && <p role={state.sent ? 'status' : 'alert'}>{state.message}</p>}
        {state.sent && <p className="guest-note">While you wait, <Link to="/activities/open-climbs">join an open climb</Link> with your account.</p>}
        <button type="submit" className="btn btn-primary" disabled={state.busy}>Send</button>
      </form>
    </section>
  );
}
