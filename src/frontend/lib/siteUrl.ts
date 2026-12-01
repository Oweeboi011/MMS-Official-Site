export const SITE_ORIGIN = 'https://www.metropolitanms.org';

// Preview, pages.dev and apex hosts must not compete with the production site in search results.
export function noIndexOffProduction(host = window.location.hostname) {
  if (host === new URL(SITE_ORIGIN).hostname) return;
  const meta = document.createElement('meta');
  meta.name = 'robots';
  meta.content = 'noindex';
  document.head.append(meta);
}
