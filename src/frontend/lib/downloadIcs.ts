// Hands a .ics to the browser so the phone or desktop calendar opens it.
export function downloadIcs(ics: string, fileName: string) {
  const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}
