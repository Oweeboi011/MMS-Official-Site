import { useState, type InputHTMLAttributes } from 'react';

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'onBlur' | 'type'> & { value: string; onChange: (text: string) => void };

// A search kept in the address. The router updates late, so what is being typed is held here until you leave
// the box; otherwise fast typing loses letters.
export default function AddressSearchInput({ value, onChange, ...rest }: Props) {
  const [draft, setDraft] = useState<string | null>(null);
  return <input {...rest} type="search" value={draft ?? value} onChange={(e) => { setDraft(e.target.value); onChange(e.target.value); }} onBlur={() => setDraft(null)} />;
}
