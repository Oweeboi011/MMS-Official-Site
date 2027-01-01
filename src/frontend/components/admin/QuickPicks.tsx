// One-tap answers under a text field; anything else can still be typed.
export default function QuickPicks({ label, options, value, disabled, onPick }: { label: string; options: string[]; value: string; disabled: boolean; onPick: (v: string) => void }) {
  if (!options.length) return null;
  return (
    <div className="admin-extras" role="group" aria-label={`Suggestions: ${label}`}>
      {options.map((o) => <button key={o} type="button" className={o === value ? 'chip is-active' : 'chip'} aria-pressed={o === value} disabled={disabled} onClick={() => onPick(o)}>{o}</button>)}
    </div>
  );
}
