// Prefixes a public-folder path with the Vite base URL.
export const asset = (path: string) => `${import.meta.env.BASE_URL}${path.replace(/^\//, '')}`;

// A site image (/images/…) or a full https link, as officers enter them.
export const imageSrc = (src: string) => (src.startsWith('/') ? asset(src) : src);

const IMAGE_WIDTHS = [640, 1280, 1920]; // made by tools/resize-images.mjs, so only in a build
const sized = (src: string, width: number) => asset(src.replace('/images/', `/images/w${width}/`));
const hasSizes = (src: string) => import.meta.env.PROD && /^\/images\/[\w-]+\.webp$/.test(src);

export const imageSet = (src: string) => (hasSizes(src) ? [...IMAGE_WIDTHS.map((w) => `${sized(src, w)} ${w}w`), `${asset(src)} 2400w`].join(', ') : undefined);

const PHOTO_SHAPE = 1.6; // width over height: a tall phone banner crops the photo, so its height decides the size

// A background photo can't pick its own size: the smallest copy that covers a banner this share of the screen's height.
export function heroImage(src: string, share = 0.5) {
  const height = Math.min(window.innerHeight * share, 820);
  const need = Math.max(window.innerWidth, height * PHOTO_SHAPE) * Math.min(window.devicePixelRatio || 1, 1.4); // darkened photo: 1.4x is sharp enough
  const width = hasSizes(src) ? IMAGE_WIDTHS.find((w) => w >= need) : undefined;
  return `url("${width ? sized(src, width) : asset(src)}")`;
}
