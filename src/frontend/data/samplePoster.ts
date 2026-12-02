// A stand-in poster for events without one: a site photo picked by kind (climbs vary by title, stable per event).
const CLIMB_PHOTOS = [
  '/images/gallery-pulag-sunrise.webp', '/images/gallery-batulao-ridge.webp', '/images/gallery-marami.webp', '/images/gallery-halcon.webp',
  '/images/gallery-arayat.webp', '/images/gallery-kibungan.webp', '/images/gallery-tarak.webp', '/images/gallery-pinatubo-crater.webp',
];
const BY_KIND: Record<string, string> = {
  training: '/images/page-bmc.webp',
  organization: '/images/section-about.webp',
  outreach: '/images/page-outreach.webp',
  conservation: '/images/section-community.webp',
  sart: '/images/page-sart.webp',
};

const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

export function samplePoster(kind: string, title: string): string {
  const k = kind.toLowerCase();
  return BY_KIND[k] ?? CLIMB_PHOTOS[hash(title) % CLIMB_PHOTOS.length];
}
