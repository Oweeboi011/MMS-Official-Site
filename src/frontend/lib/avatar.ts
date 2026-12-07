// A steady colour per person for the avatar chip (0-359).
export const hueOf = (key: string): number => [...key].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);

export const initials = (name: string): string =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || '?';
