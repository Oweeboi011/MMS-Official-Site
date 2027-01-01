import { useState, type InputHTMLAttributes } from 'react';

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'onBlur' | 'type'> & { value: string; onChange: (text: string) => void };

// A search kept in the address. The router updates late, so fast typing would lose letters: what is typed is held
// here until you leave the box, or the address changes to something not typed here (Back, a link).
export default function AddressSearchInput({ value, onChange, ...rest }: Props) {
  const [typed, setTyped] = useState<string[]>([]);
  const [seen, setSeen] = useState(value);
  if (seen !== value) {
    setSeen(value);
    setTyped(typed.includes(value) ? typed.slice(typed.indexOf(value) + 1) : []); // keep only what is still on its way
  }
  const type = (text: string) => { setTyped([...typed, text]); onChange(text); };
  return <input {...rest} type="search" value={typed.at(-1) ?? value} onChange={(e) => type(e.target.value)} onBlur={() => setTyped([])} />;
}
