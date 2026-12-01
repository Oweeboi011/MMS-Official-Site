import { useSiteSettings } from '../services/useSiteData';

export default function Ticker() {
  const { tickerItems } = useSiteSettings();
  // Items are rendered twice so the -50% translate loops seamlessly.
  const items = [...tickerItems, ...tickerItems];
  return (
    <div className="ticker" aria-hidden="true">
      <div className="ticker-track">
        {items.map((item, i) => <span key={i}>{item}</span>)}
      </div>
    </div>
  );
}
