// Placeholder rows while a list loads: the page keeps its shape instead of jumping when data arrives.
// Screen readers hear the label once (role="status").
export default function Skeleton({ label, rows = 3 }: { label: string; rows?: number }) {
  return (
    <div className="skeleton-list" role="status" aria-label={label}>
      {Array.from({ length: rows }, (_, i) => <span key={i} className="skeleton" />)}
    </div>
  );
}
