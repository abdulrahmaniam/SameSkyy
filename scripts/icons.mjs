import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const publicDir = fileURLToPath(new URL('../public/', import.meta.url));
const iconDir = path.join(publicDir, 'icons');
const source = path.join(publicDir, 'icon.svg');

await mkdir(iconDir, { recursive: true });

const jobs = [
  [180, 'icon-180.png'],
  [192, 'icon-192.png'],
  [512, 'icon-512.png'],
  [512, 'icon-maskable-512.png'],
];

for (const [size, name] of jobs) {
  await sharp(source)
    .resize(size, size, { fit: 'contain' })
    .png({ compressionLevel: 9 })
    .toFile(path.join(iconDir, name));
  console.log(`wrote icons/${name}`);
}
