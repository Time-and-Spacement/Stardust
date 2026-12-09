import test from 'node:test';
import assert from 'node:assert/strict';
import { access, copyFile, mkdir, mkdtemp, rm } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const scriptPath = join(repoRoot, 'scripts', 'prepare-web.mjs');
const requiredFiles = [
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

test('prepare-web stages every page, imported module, and local visual asset', async () => {
  const fixture = await mkdtemp(join(tmpdir(), 'stardust-web-stage-'));
  try {
    for (const relativePath of requiredFiles) {
      const source = join(repoRoot, relativePath);
      const target = join(fixture, relativePath);
      await mkdir(dirname(target), { recursive: true });
      await copyFile(source, target);
    }

    const result = spawnSync(process.execPath, [scriptPath], {
      cwd: fixture,
      encoding: 'utf8'
    });
    assert.equal(result.status, 0, result.stderr || result.stdout);

    for (const relativePath of requiredFiles) {
      await access(join(fixture, 'www', relativePath));
    }
  } finally {
    await rm(fixture, { recursive: true, force: true });
  }
});
