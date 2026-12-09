import { copyFile, mkdir, rm, stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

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
  'sw.js',
  'music-tab.mjs',
  'music-local-library.mjs',
  'music-sync-policy.mjs',
  'thought-category-policy.mjs',
  'assets/mood-illustrations.svg'
];

await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });

for (const name of files) {
  const source = resolve(root, name);
  const destination = resolve(out, name);
  try {
    await stat(source);
  } catch {
    throw new Error(`Required Stardust web asset is missing: ${name}`);
  }
  await mkdir(dirname(destination), { recursive: true });
  await copyFile(source, destination);
}

console.log(`Prepared ${files.length} Stardust web files in www/.`);
