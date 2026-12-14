import type { HomeBlock } from '../data/headings';
import { useHeading } from '../services/useSiteData';

// Eyebrow, title and intro of a home block; admins override them in Site settings → Headings.
export default function SectionHead({ block, color }: { block: HomeBlock; color?: string }) {
  const h = useHeading(block);
  return (
    <div className="section-head">
      <div>{h.eyebrow && <div className="eyebrow" style={color ? { color } : undefined}>{h.eyebrow}</div>}<h2>{h.title}</h2></div>
      {h.intro && <p>{h.intro}</p>}
    </div>
  );
}
