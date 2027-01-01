// Saves a file from the browser.
export function saveBlob(name: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000); // Safari starts the download after click returns
}

export const downloadFile = (name: string, parts: string[], type: string) => saveBlob(name, new Blob(parts, { type: `${type};charset=utf-8` }));

// BOM so Excel reads UTF-8 names (ñ, accents).
export const downloadCsv = (name: string, csv: string) =>
  downloadFile(`${name.replace(/[^\w-]+/g, '_') || 'registrations'}.csv`, ['\uFEFF', csv], 'text/csv');
