import { linkLabel } from '../data/climbContacts';

// A contact's "mobile": a number calls; a link (Facebook page, form) opens in a new tab.
export default function ContactReach({ value }: { value: string }) {
  if (!value) return <>—</>;
  if (/^https:\/\//.test(value)) return <a href={value} target="_blank" rel="noopener noreferrer">{linkLabel(value)}</a>;
  return <a href={`tel:${value.replace(/[^\d+]/g, '')}`}>{value}</a>;
}
