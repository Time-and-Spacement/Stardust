import { mkdir, copyFile, rm } from 'node:fs/promises';
import { resolve } from 'node:path';

const root = process.cwd();
const out = resolve(root, 'www');
const files = [
  'index.html',
  'space_planner.html',
  'manifest.webmanifest',
  'icon-192.webp',
  'icon-512.webp',
  'icon-192.png',
  'icon-512.png',
  'loading-screen.jpg',
  'sw.js'
];

await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
for (const name of files) await copyFile(resolve(root, name), resolve(out, name));
console.log(`Prepared ${files.length} Stardust web files in www/.`);
