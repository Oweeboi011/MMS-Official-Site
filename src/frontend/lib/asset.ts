// Prefixes a public-folder path with the Vite base URL.
export const asset = (path: string) => `${import.meta.env.BASE_URL}${path.replace(/^\//, '')}`;

// A site image (/images/…) or a full https link, as officers enter them.
export const imageSrc = (src: string) => (src.startsWith('/') ? asset(src) : src);
