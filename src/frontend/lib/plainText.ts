// For places that show plain text only (Facebook posts, link previews): rich text marks become bullets, plain words and bare links.
export const plainText = (rich = '') => rich
  .replace(/\[([^\][\n]+)\]\((https:[^()\s]+)\)/g, (_, label: string, url: string) => (label === url ? url : [label, url].join(': ')))
  .replace(/^[ \t]*[-*] +/gm, '• ').replace(/^#{1,6} +/gm, '').replace(/\*\*|`/g, '').replace(/(^|[\s(])\*([^*\n]+)\*/g, '$1$2')
  .replace(/\n{3,}/g, '\n\n').trim();
