// Smaller copies of the site photos for phones, written into dist after the build: /images/w640/….
import { mkdir, readdir } from 'node:fs/promises';
import sharp from 'sharp';

const WIDTHS = [640, 1280, 1920]; // keep in step with IMAGE_WIDTHS in src/frontend/lib/asset.ts
const from = 'public/images';
const files = (await readdir(from)).filter((f) => f.endsWith('.webp'));
for (const width of WIDTHS) {
  const to = `dist/images/w${width}`;
  await mkdir(to, { recursive: true });
  await Promise.all(files.map((f) => sharp(`${from}/${f}`).resize({ width, withoutEnlargement: true }).webp({ quality: 74 }).toFile(`${to}/${f}`)));
}
console.log(`images: ${files.length} photos in ${WIDTHS.join(' and ')} px`);
