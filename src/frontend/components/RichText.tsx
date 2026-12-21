// #174 lightweight markdown: **bold** and `code` (paths, keys), rendered as elements (never as HTML).
const code = (text: string, at: number) => text.split('`').map((part, i) => (i % 2 ? <code key={`${at}-${i}` /* fixed text: position is the identity */}>{part}</code> : part));

export default function RichText({ text }: { text: string }) {
  return text.split('**').map((part, i) => (i % 2 ? <strong key={i /* fixed text: position is the identity */}>{part}</strong> : code(part, i)));
}
