// The 11-character video id of a YouTube link (watch, youtu.be, shorts, embed, live), or '' for anything else.
const HOSTS = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be', 'www.youtube-nocookie.com']);
const ID = /^[\w-]{11}$/;

export function youtubeId(link: string): string {
  let url: URL;
  try { url = new URL(link.trim()); } catch { return ''; }
  if (url.protocol !== 'https:' || !HOSTS.has(url.hostname)) return '';
  const parts = url.pathname.split('/').filter(Boolean);
  const pathId = ['shorts', 'embed', 'live'].includes(parts[0] ?? '') ? parts[1] : '';
  const id = url.hostname === 'youtu.be' ? parts[0] : url.searchParams.get('v') ?? pathId;
  return id && ID.test(id) ? id : '';
}
