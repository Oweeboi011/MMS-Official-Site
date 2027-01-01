// Saves text as a file in the browser.
export function downloadFile(name: string, parts: string[], type: string) {
  const url = URL.createObjectURL(new Blob(parts, { type: `${type};charset=utf-8` }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000); // Safari starts the download after click returns
}

// BOM so Excel reads UTF-8 names (ñ, accents).
export const downloadCsv = (name: string, csv: string) =>
  downloadFile(`${name.replace(/[^\w-]+/g, '_') || 'registrations'}.csv`, ['\uFEFF', csv], 'text/csv');
