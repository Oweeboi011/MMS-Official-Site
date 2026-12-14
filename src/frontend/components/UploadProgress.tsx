// A real progress bar while a file uploads (null = nothing uploading). Screen readers get the percentage.
export default function UploadProgress({ value, label = 'Uploading' }: { value: number | null; label?: string }) {
  if (value === null) return null;
  const pct = Math.round(Math.min(1, Math.max(0, value)) * 100);
  return (
    <div className="upload-progress" role="status">
      <progress max={100} value={pct} aria-label={label}>{pct}%</progress>
      <span>{label}… {pct}%</span>
    </div>
  );
}
